import os
import sys
import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(BASE_DIR)
sys.path.insert(0, os.path.join(PROJECT_ROOT, "backend"))

from main import app


class TestCloudSyncAuth(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def test_01_firebase_login_rejects_empty_token(self):
        res = self.client.post("/api/auth/firebase", json={"idToken": "   "})
        self.assertEqual(res.status_code, 400)

    def test_02_firebase_login_honors_selected_name_and_4_rbac_roles(self):
        fake_verified = {
            "uid": "uid_cloud_clinician_1",
            "email": "cloud.clinician@hospital.test",
            "email_verified": True,
            "name": "Google Display Name",
        }
        with patch("routers.auth._verify_firebase_id_token", return_value=fake_verified):
            res = self.client.post(
                "/api/auth/firebase",
                json={
                    "idToken": "valid-mock-token",
                    "name": "Dr. Custom Name",
                    "role": "admin",
                },
            )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertTrue(body.get("token"))
        self.assertEqual(body["user"]["email"], "cloud.clinician@hospital.test")
        self.assertEqual(body["user"]["name"], "Dr. Custom Name")
        self.assertEqual(body["user"]["role"], "admin")

        # Subsequent reload without role/name preserves existing selection
        with patch("routers.auth._verify_firebase_id_token", return_value=fake_verified):
            res_reload = self.client.post(
                "/api/auth/firebase",
                json={"idToken": "valid-mock-token"},
            )
        self.assertEqual(res_reload.status_code, 200)
        self.assertEqual(res_reload.json()["user"]["name"], "Dr. Custom Name")
        self.assertEqual(res_reload.json()["user"]["role"], "admin")

    def test_03_firebase_login_defaults_bootstrap_admin_when_no_role_specified(self):
        fake_verified = {
            "uid": "uid_bootstrap_admin",
            "email": "dakshmehra817@gmail.com",
            "email_verified": True,
            "name": "Daksh Mehra",
        }
        with patch("routers.auth._verify_firebase_id_token", return_value=fake_verified):
            res = self.client.post(
                "/api/auth/firebase",
                json={"idToken": "valid-bootstrap-token"},
            )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["user"]["role"], "admin")

        # Selecting a different RBAC role via Google login switches cleanly
        with patch("routers.auth._verify_firebase_id_token", return_value=fake_verified):
            res_switch = self.client.post(
                "/api/auth/firebase",
                json={"idToken": "valid-bootstrap-token", "role": "intern", "name": "Dr. Daksh Intern"},
            )
        self.assertEqual(res_switch.status_code, 200)
        self.assertEqual(res_switch.json()["user"]["role"], "intern")
        self.assertEqual(res_switch.json()["user"]["name"], "Dr. Daksh Intern")

    def test_03b_firebase_email_password_unverified_clinician_can_sign_in(self):
        fake_pw_user = {
            "uid": "uid_pw_clinician",
            "email": "pw.clinician@hospital.test",
            "email_verified": False,
            "name": "pw.clinician",
        }
        with patch("routers.auth._verify_firebase_id_token", return_value=fake_pw_user):
            res = self.client.post(
                "/api/auth/firebase",
                json={
                    "idToken": "valid-pw-token",
                    "role": "junior",
                    "name": "Dr. Password Clinician",
                },
            )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["user"]["role"], "junior")
        self.assertEqual(res.json()["user"]["name"], "Dr. Password Clinician")

    def test_03c_firebase_login_restores_firestore_default_role_on_fresh_instance(self):
        fake_verified = {
            "uid": "uid_restored_role_user",
            "email": "restored.role@hospital.test",
            "email_verified": True,
            "name": "Dr. Restored Role",
        }
        # First login on a fresh container passes defaultRole from Firestore (no explicit role override)
        with patch("routers.auth._verify_firebase_id_token", return_value=fake_verified):
            res = self.client.post(
                "/api/auth/firebase",
                json={
                    "idToken": "valid-restored-token",
                    "defaultRole": "intern",
                },
            )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["user"]["role"], "intern")

        # Explicit switch to consultant followed by silent reload with defaultRole='intern' preserves consultant
        with patch("routers.auth._verify_firebase_id_token", return_value=fake_verified):
            res_switch = self.client.post(
                "/api/auth/firebase",
                json={"idToken": "valid-restored-token", "role": "consultant"},
            )
        self.assertEqual(res_switch.status_code, 200)
        self.assertEqual(res_switch.json()["user"]["role"], "consultant")

        with patch("routers.auth._verify_firebase_id_token", return_value=fake_verified):
            res_reload = self.client.post(
                "/api/auth/firebase",
                json={"idToken": "valid-restored-token", "defaultRole": "intern"},
            )
        self.assertEqual(res_reload.status_code, 200)
        self.assertEqual(res_reload.json()["user"]["role"], "consultant")

    def test_04_hydrate_requires_auth(self):
        res = self.client.post("/api/auth/sync/hydrate", json={"patients": []})
        self.assertEqual(res.status_code, 401)

    def test_05_hydrate_is_idempotent_and_isolated(self):
        fake_verified = {
            "uid": "uid_hydrate_user",
            "email": "hydrate.user@hospital.test",
            "name": "Dr. Hydrate",
        }
        with patch("routers.auth._verify_firebase_id_token", return_value=fake_verified):
            auth_res = self.client.post(
                "/api/auth/firebase",
                json={"idToken": "valid-hydrate-token", "role": "junior"},
            )
        self.assertEqual(auth_res.status_code, 200)
        token = auth_res.json()["token"]
        headers = {"Authorization": f"Bearer {token}"}

        payload = {
            "patients": [
                {
                    "patientId": "PAT-CLOUD-101",
                    "name": "Cloud Synced Patient",
                    "age": 48,
                    "gender": "Female",
                    "weight": 62.5,
                    "region": "Delhi",
                    "bloodGroup": "B+",
                    "diabetes": True,
                }
            ],
            "cases": [
                {
                    "caseNumber": "CASE-CLOUD-101",
                    "patientExternalId": "PAT-CLOUD-101",
                    "patientName": "Cloud Synced Patient",
                    "infectionType": "uti",
                    "severity": "moderate",
                    "organism": "Escherichia coli",
                    "status": "open",
                    "icuStatus": False,
                    "priorAntibiotics": True,
                }
            ],
            "amrRecords": [
                {
                    "recordId": "AMR-CLOUD-101",
                    "patientExternalId": "PAT-CLOUD-101",
                    "specimenType": "urine",
                    "collectionDate": "2026-11-30",
                    "organism": "Escherichia coli",
                    "predictedRisk": "medium",
                    "recommendedDrug": "Nitrofurantoin",
                }
            ],
            "adrReports": [
                {
                    "reportNumber": "ADR-CLOUD-101",
                    "drugName": "Ciprofloxacin",
                    "reactionDescription": "Mild rash after oral dose",
                    "severity": "mild",
                    "outcome": "recovered",
                    "status": "submitted",
                }
            ],
        }

        first = self.client.post("/api/auth/sync/hydrate", json=payload, headers=headers)
        self.assertEqual(first.status_code, 200)
        self.assertEqual(
            first.json()["hydrated"],
            {"patients": 1, "cases": 1, "amrRecords": 1, "adrReports": 1},
        )

        # Second call must be idempotent (0 duplicates created)
        second = self.client.post("/api/auth/sync/hydrate", json=payload, headers=headers)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(
            second.json()["hydrated"],
            {"patients": 0, "cases": 0, "amrRecords": 0, "adrReports": 0},
        )

        # Verify hydrated records appear in standard API listings for this user
        pats = self.client.get("/api/patients", headers=headers).json()["patients"]
        self.assertTrue(any(p["patientId"] == "PAT-CLOUD-101" for p in pats))


if __name__ == "__main__":
    unittest.main()
