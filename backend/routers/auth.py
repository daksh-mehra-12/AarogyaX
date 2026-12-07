import json
import os
import secrets
import urllib.request
import urllib.error
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from werkzeug.security import generate_password_hash, check_password_hash

from database import get_db
from models import User, Patient, Case, AmrRecord, ADRReport
from schemas import (
    LoginRequest,
    RegisterRequest,
    AuthResponse,
    UserResponse,
    FirebaseAuthRequest,
    CloudSyncHydrateRequest,
)
from auth import create_access_token, get_current_user

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

BOOTSTRAP_ADMIN_EMAIL = "dakshmehra817@gmail.com"
FIREBASE_CONFIG_PATH = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "firebase-applet-config.json")
)


def _load_firebase_api_key() -> str:
    env_key = os.environ.get("FIREBASE_API_KEY", "").strip()
    if env_key:
        return env_key
    if os.path.isfile(FIREBASE_CONFIG_PATH):
        try:
            with open(FIREBASE_CONFIG_PATH, "r", encoding="utf-8") as fp:
                cfg = json.load(fp)
                return str(cfg.get("apiKey", "")).strip()
        except Exception:
            return ""
    return ""


def _verify_firebase_id_token(id_token: str) -> dict:
    api_key = _load_firebase_api_key()
    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Firebase authentication is not configured on this server.",
        )

    url = f"https://identitytoolkit.googleapis.com/v1/accounts:lookup?key={api_key}"
    payload = json.dumps({"idToken": id_token}).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            body = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired Google sign-in token. Please sign in again.",
        )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to reach Firebase authentication servers. Please retry.",
        )

    users = body.get("users") or []
    if not users:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="No verified Firebase account found for this token.",
        )
    user_info = users[0]
    email = str(user_info.get("email") or "").strip().lower()
    email_verified = bool(user_info.get("emailVerified"))
    uid = str(user_info.get("localId") or "").strip()
    display_name = str(user_info.get("displayName") or "").strip()
    if not uid or not email:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="A valid Firebase account email is required.",
        )
    return {
        "uid": uid,
        "email": email,
        "email_verified": email_verified,
        "name": display_name or email.split("@")[0],
    }


@router.post("/firebase", response_model=AuthResponse)
def firebase_login(data: FirebaseAuthRequest, db: Session = Depends(get_db)):
    id_token = (data.idToken or "").strip()
    if not id_token:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Firebase ID token is required",
        )

    verified = _verify_firebase_id_token(id_token)
    email = verified["email"]
    email_verified = bool(verified.get("email_verified", False))
    requested_name = (data.name or "").strip()[:100]
    name = (requested_name or verified["name"])[:100]

    requested_role = (data.role or "").strip().lower()
    default_role = (data.defaultRole or "").strip().lower()
    allowed_roles = ("intern", "junior", "consultant", "admin")

    user = db.query(User).filter(User.email == email).first()
    if not user:
        if requested_role in allowed_roles:
            assigned_role = requested_role
        elif default_role in allowed_roles:
            assigned_role = default_role
        elif email == BOOTSTRAP_ADMIN_EMAIL and email_verified:
            assigned_role = "admin"
        else:
            assigned_role = "consultant"

        # Generate unguessable random hash so local password login cannot bypass Firebase Auth
        random_pw_hash = generate_password_hash(secrets.token_urlsafe(32))
        user = User(name=name, email=email, password=random_pw_hash, role=assigned_role)
        db.add(user)
        db.commit()
        db.refresh(user)
    else:
        changed = False
        if requested_name and user.name != requested_name:
            user.name = requested_name
            changed = True
        elif not user.name and name:
            user.name = name
            changed = True
        if requested_role in allowed_roles and user.role != requested_role:
            user.role = requested_role
            changed = True
        if changed:
            db.commit()
            db.refresh(user)

    token = create_access_token(user.id, user.role)
    return {
        "token": token,
        "user": user.to_dict(),
    }


@router.post("/sync/hydrate")
def hydrate_cloud_records(
    data: CloudSyncHydrateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Idempotently hydrate the authenticated user's Cloud Firestore records into this instance."""
    patient_id_map = {}
    synced = {"patients": 0, "cases": 0, "amrRecords": 0, "adrReports": 0}

    # 1. Hydrate Patients owned by current_user
    for p in data.patients or []:
        ext_pid = str(p.get("patientId") or "").strip()[:50]
        p_name = str(p.get("name") or "").strip()[:100]
        if not ext_pid or not p_name:
            continue
        existing = db.query(Patient).filter(Patient.patient_id == ext_pid).first()
        if existing:
            if existing.created_by == current_user.id:
                patient_id_map[ext_pid] = existing.id
            continue
        new_p = Patient(
            patient_id=ext_pid,
            name=p_name,
            age=int(p.get("age") or 0),
            gender=str(p.get("gender") or "Other")[:20],
            weight=float(p["weight"]) if p.get("weight") is not None else 60.0,
            region=str(p.get("region") or "India")[:100],
            blood_group=str(p.get("bloodGroup") or "O+")[:10],
            diabetes=bool(p.get("diabetes", False)),
            ckd=bool(p.get("ckd", False)),
            pregnancy=bool(p.get("pregnancy", False)),
            immunocompromised=bool(p.get("immunocompromised", False)),
            created_by=current_user.id,
        )
        db.add(new_p)
        db.flush()
        patient_id_map[ext_pid] = new_p.id
        synced["patients"] += 1

    # Load all existing patients for current_user so cases/AMR can link cleanly
    for p_row in db.query(Patient).filter(Patient.created_by == current_user.id).all():
        patient_id_map[p_row.patient_id] = p_row.id

    # 2. Hydrate Clinical Cases
    for c in data.cases or []:
        case_num = str(c.get("caseNumber") or "").strip()[:50]
        if not case_num:
            continue
        if db.query(Case).filter(Case.case_number == case_num).first():
            continue
        ext_pid = str(c.get("patientExternalId") or "").strip()
        linked_pid = patient_id_map.get(ext_pid)
        if not linked_pid:
            # Ensure a linked patient exists for foreign-key integrity
            fallback_pid = ext_pid or f"PAT-{case_num}"[:50]
            fallback_name = str(c.get("patientName") or "Synced Patient")[:100]
            existing_fb = db.query(Patient).filter(Patient.patient_id == fallback_pid).first()
            if existing_fb and existing_fb.created_by == current_user.id:
                linked_pid = existing_fb.id
            elif not existing_fb:
                fb_p = Patient(
                    patient_id=fallback_pid,
                    name=fallback_name,
                    age=40,
                    gender="Other",
                    created_by=current_user.id,
                )
                db.add(fb_p)
                db.flush()
                linked_pid = fb_p.id
                patient_id_map[fallback_pid] = fb_p.id
            else:
                continue

        new_case = Case(
            case_number=case_num,
            patient_id=linked_pid,
            infection_type=str(c.get("infectionType") or "uti")[:50],
            severity=str(c.get("severity") or "moderate")[:20],
            icu_status=bool(c.get("icuStatus", False)),
            prior_antibiotics=bool(c.get("priorAntibiotics", False)),
            organism=str(c.get("organism") or "")[:100] or None,
            status=str(c.get("status") or "open")[:20],
            created_by=current_user.id,
        )
        db.add(new_case)
        synced["cases"] += 1

    # 3. Hydrate AMR Records
    for r in data.amrRecords or []:
        rec_id = str(r.get("recordId") or "").strip()[:50]
        if not rec_id:
            continue
        if db.query(AmrRecord).filter(AmrRecord.record_id == rec_id).first():
            continue
        ext_pid = str(r.get("patientExternalId") or "").strip()
        linked_pid = patient_id_map.get(ext_pid)
        new_rec = AmrRecord(
            record_id=rec_id,
            patient_id=linked_pid,
            specimen_type=str(r.get("specimenType") or "blood")[:50],
            collection_date=str(r.get("collectionDate") or "2026-01-01")[:20],
            organism=str(r.get("organism") or "Escherichia coli")[:100],
            culture_result=str(r.get("cultureResult") or "positive")[:50],
            department=str(r.get("department") or "General Medicine")[:100],
            laboratory_notes=str(r.get("laboratoryNotes") or "")[:4000] or None,
            has_prediction=bool(r.get("predictedRisk") or r.get("recommendedDrug")),
            predicted_risk=str(r.get("predictedRisk") or "")[:20] or None,
            recommended_drug=str(r.get("recommendedDrug") or "")[:100] or None,
            created_by=current_user.id,
        )
        db.add(new_rec)
        synced["amrRecords"] += 1

    # 4. Hydrate ADR Reports
    for a in data.adrReports or []:
        rep_num = str(a.get("reportNumber") or "").strip()[:50]
        if not rep_num:
            continue
        if db.query(ADRReport).filter(ADRReport.report_number == rep_num).first():
            continue
        new_adr = ADRReport(
            report_number=rep_num,
            drug_name=str(a.get("drugName") or "Unknown")[:100],
            reaction_description=str(a.get("reactionDescription") or "")[:2000],
            severity=str(a.get("severity") or "moderate")[:20],
            outcome=str(a.get("outcome") or "recovering")[:50],
            onset_date=str(a.get("onsetDate") or "")[:20] or None,
            status=str(a.get("status") or "submitted")[:20],
            created_by=current_user.id,
        )
        db.add(new_adr)
        synced["adrReports"] += 1

    db.commit()
    return {"status": "synced", "hydrated": synced}


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(data: RegisterRequest, db: Session = Depends(get_db)):
    name = data.name.strip()
    email = data.email.strip().lower()
    password = data.password
    role = data.role or "intern"

    if role not in ["admin", "intern", "junior", "consultant"]:
        role = "intern"

    if not name or not email or not password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Name, email and password are required"
        )

    existing = db.query(User).filter(User.email == email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email already exists"
        )

    hashed_pw = generate_password_hash(password)
    new_user = User(name=name, email=email, password=hashed_pw, role=role)
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    token = create_access_token(new_user.id, new_user.role)
    return {
        "token": token,
        "user": new_user.to_dict()
    }

@router.post("/login", response_model=AuthResponse)
def login(data: LoginRequest, db: Session = Depends(get_db)):
    email = data.email.strip().lower()
    password = data.password

    if not email or not password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email and password are required"
        )

    user = db.query(User).filter(User.email == email).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="No account found with this email. Please sign in with Google (Cloud Sync) or register on this instance."
        )

    if not check_password_hash(user.password, password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect password. Please verify and try again."
        )

    token = create_access_token(user.id, user.role)
    return {
        "token": token,
        "user": user.to_dict()
    }

@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user.to_dict()
