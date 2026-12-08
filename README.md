<p align="center">
  <img src="public/logo.jpg" alt="AarogyaX logo" width="132">
</p>

<h1 align="center">AarogyaX</h1>
<p align="center"><strong>AI-Based Healthcare Intelligence System</strong></p>
<p align="center">An educational full-stack platform for antimicrobial-resistance research, clinical record workflows, and healthcare decision-support prototypes.</p>

<p align="center">
  <a href="https://aarogyax.onrender.com"><img src="https://img.shields.io/badge/Live%20Demo-Open-0f9d8a?style=for-the-badge" alt="Open live demo"></a>
  <a href="https://aarogyax.onrender.com/api/health"><img src="https://img.shields.io/badge/API%20Health-Check-2563eb?style=for-the-badge" alt="Check API health"></a>
  <a href="https://github.com/daksh-mehra-12/AarogyaX"><img src="https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github" alt="GitHub repository"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-Frontend-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Node.js-24-339933?logo=nodedotjs&logoColor=white" alt="Node.js 24">
  <img src="https://img.shields.io/badge/FastAPI-Backend-009688?logo=fastapi&logoColor=white" alt="FastAPI">
  <img src="https://img.shields.io/badge/scikit--learn-ML-F7931E?logo=scikitlearn&logoColor=white" alt="scikit-learn">
  <img src="https://img.shields.io/badge/Firebase-Auth%20%26%20Firestore-FFCA28?logo=firebase&logoColor=black" alt="Firebase">
  <img src="https://img.shields.io/badge/Docker-Deployment-2496ED?logo=docker&logoColor=white" alt="Docker">
  <img src="https://img.shields.io/badge/Tests-87%20passed-2E8B57" alt="87 tests passed in this verification">
  <img src="https://img.shields.io/badge/npm%20audit-0%20findings-2E8B57" alt="No npm audit findings in this verification">
</p>

> **Responsible-use notice:** AarogyaX is an educational and research-oriented decision-support project. It is not a clinically validated, certified, or autonomous diagnostic system. Do not enter real, identifiable, or confidential patient information into the public demonstration.

## Contents

- [Overview](#overview)
- [Healthcare problem and project objectives](#healthcare-problem-and-project-objectives)
- [Implemented features](#implemented-features)
- [Application screenshots](#application-screenshots)
- [Technology stack](#technology-stack)
- [System architecture](#system-architecture)
- [Application workflows](#application-workflows)
- [Machine-learning methodology](#machine-learning-methodology)
- [Database architecture](#database-architecture)
- [Authentication, authorization, and security](#authentication-authorization-and-security)
- [API documentation](#api-documentation)
- [Repository structure](#repository-structure)
- [Local installation](#local-installation)
- [Environment configuration](#environment-configuration)
- [Docker and Render deployment](#docker-and-render-deployment)
- [Testing and quality assurance](#testing-and-quality-assurance)
- [Limitations and responsible AI](#limitations-and-responsible-ai)
- [Future work](#future-work)
- [Author](#author)
- [Healthcare disclaimer](#healthcare-disclaimer)
- [License](#license)

## Overview

AarogyaX brings several healthcare software prototypes into one application: patient and case records, antimicrobial-resistance (AMR) data entry and prediction, antibiogram views, adverse drug reaction (ADR) reporting, stewardship summaries, analytics, and an AI-assisted information interface.

The repository contains a React/TypeScript single-page application, a Node.js/Express web server, a Python/FastAPI API, SQLAlchemy data models, Firebase Authentication and Firestore integration, and four saved scikit-learn pipelines. The Node process serves the built frontend and reverse-proxies API and OpenAPI traffic to FastAPI.

**Project status:** deployed at [aarogyax.onrender.com](https://aarogyax.onrender.com). At the time this README was prepared, the public health endpoint reported a healthy service and database and the presence of the ML metadata file. That endpoint checks metadata-file presence; it is not an end-to-end validation of every saved model.

## Healthcare problem and project objectives

Antimicrobial resistance occurs when microorganisms become less susceptible to medicines used to treat infections. It makes infection management more difficult and increases the value of reliable, appropriately interpreted susceptibility information and antimicrobial stewardship.

The repository explores how software can bring structured clinical workflows and AMR surveillance data together. Its included dataset is a small table of infection, organism, antibiotic, sensitivity, and resistance percentages; it is not a patient-level clinical cohort.

### Proposed solution

AarogyaX provides a web interface for entering and reviewing patient, case, laboratory susceptibility, and ADR records. Its experimental AMR module uses the bundled surveillance table and saved classification pipelines to produce a risk category, class-probability values, and a heuristic-ranked list of candidate drugs. The application also exposes dashboard summaries and a question-and-answer assistant with optional Gemini API integration.

These are software and research prototypes. They do not establish clinical effectiveness, patient benefit, or fitness for treatment decisions.

### Objectives

- Demonstrate a full-stack healthcare application across React, TypeScript, Express, and FastAPI.
- Explore structured AMR record collection, antibiogram aggregation, and reproducible model-training code.
- Implement examples of authentication, role-aware interfaces, scoped records, and Firestore security rules.
- Present clinical workflow data through searchable screens, summaries, and generated PDF reports.
- Make the constraints and evaluation risks of a small experimental dataset visible to users.

## Implemented features

| Area | Implemented behavior |
|---|---|
| Sign-in and registration | Email/password forms, Google sign-in through Firebase Authentication, password reset flow, and backend-issued bearer tokens. |
| Patient records | Register and search patients; view profiles, linked cases, AMR/ADR history, and recorded vital signs. |
| Clinical cases | Create, list, view, update, and delete cases; add case notes and produce case PDFs. |
| AMR laboratory records | Record specimen and organism information, test methods, optional patient linkage, and multiple susceptibility results including MIC/breakpoint fields. |
| AMR prediction | Select one of four saved models; view a predicted risk category, model class probabilities, model metadata, and a heuristic candidate-drug ranking. |
| AMR history and antibiogram | Search/filter stored AMR records and render susceptibility aggregates from saved AMR/culture records. |
| ADR reporting | Create, review, update, and delete ADR reports; view report details and generate ADR PDFs. |
| Medication interaction checker | Run local, hard-coded interaction and patient-context checks; optionally request a Gemini-generated summary when an API key is configured. |
| Stewardship and analytics | View stewardship summaries and dashboard, activity, resistance-trend, drug-usage, and organism-frequency endpoints. |
| AI assistant | Submit healthcare-related prompts to an optional Gemini API integration; without a usable API response, the backend returns a built-in rule-based response. This is not a retrieval-augmented or validated clinical knowledge system. |
| Reports and email | Generate patient/case/ADR/stewardship PDFs. SMTP delivery is used when configured; without SMTP credentials, the stewardship email helper reports a simulated queue result. |
| Settings and role-aware UI | Protected settings route, role-specific navigation/access presentation, and restricted/limited-access banners. |
| Firestore sync | Firebase user profiles and selected patient, case, AMR, and ADR records can be mirrored/hydrated between Firestore and the API-backed database. |

Feature availability and access depend on authentication, user role, and service configuration. Some screens require external Firebase or Gemini configuration.

## Application screenshots

These images were captured from the live public deployment at **1920 × 1080**. They show the actual unauthenticated pages; no credentials or patient records were entered. Example name and email placeholder text is masked in the screenshots.

<p align="center">
  <img src="docs/screenshots/login.jpg" alt="AarogyaX public login screen" width="820">
  <br><em>Public login screen</em>
</p>

<p align="center">
  <img src="docs/screenshots/registration.jpg" alt="AarogyaX public practitioner registration screen" width="820">
  <br><em>Public registration screen</em>
</p>

The dashboard and feature routes are protected. No authorized synthetic demo account was supplied, so those pages were not opened, accessed, or represented with fabricated screenshots. To extend this gallery, sign in with an authorized demo account containing synthetic data and capture the relevant pages without exposing personal information.

## Technology stack

| Layer | Technologies verified in the repository |
|---|---|
| Web client | React 19, TypeScript, Vite, Tailwind CSS, Radix-based UI components, Wouter, TanStack Query, Recharts |
| Web server | Node.js 24 Docker base image, Express 4, TypeScript runtime via `tsx` |
| API | Python, FastAPI, Pydantic, Uvicorn |
| Persistence | SQLAlchemy; SQLite by default, configurable through `DATABASE_URL` (PostgreSQL URL normalization is present) |
| Machine learning | scikit-learn, pandas, NumPy, joblib; Random Forest, Gradient Boosting, Decision Tree, Logistic Regression |
| Identity and cloud data | Firebase Authentication, Google provider, Cloud Firestore, Firestore Security Rules, backend HS256 JWT |
| Reports | ReportLab PDFs; optional SMTP email delivery |
| Packaging and hosting | Docker; Render deployment configuration is represented by the Docker-based application and deployment branch |
| Tests | Node test runner through `tsx`; Python `unittest` and FastAPI `TestClient`; Firestore rule invariant tests |

The application also calls the Gemini Generative Language API when `GEMINI_API_KEY` or `GOOGLE_API_KEY` is configured. That integration is optional.

## System architecture

The following diagram reflects the checked-in runtime wiring. Firebase/Firestore and Gemini are external services; SQLite is the default SQL database and `DATABASE_URL` can select another SQLAlchemy-supported database.

```mermaid
flowchart LR
    U[User] --> B[Browser]
    B --> FE[React and TypeScript SPA]
    FE -->|same-origin API requests with bearer token| N[Node.js and Express]
    FE -->|Firebase sign-in and scoped cloud records| F[Firebase Auth and Cloud Firestore]
    N -->|serves built dist assets| FE
    N -->|proxies /api, /docs, /redoc, /openapi.json| API[FastAPI]
    API --> ORM[SQLAlchemy]
    ORM --> DB[(SQLite default or DATABASE_URL)]
    API --> ML[Prediction service]
    ML --> PKL[Four joblib model pipelines and metadata]
    API -. optional prompt request .-> G[Gemini API]
    API --> PDF[ReportLab PDF generation]
```

### Frontend-to-backend communication

```mermaid
sequenceDiagram
    actor User
    participant UI as React SPA
    participant Auth as Firebase Auth
    participant Express as Express server
    participant API as FastAPI
    participant DB as SQL database
    User->>UI: Use a protected feature
    UI->>Auth: Sign in, when using Firebase
    Auth-->>UI: Firebase identity token
    UI->>Express: Same-origin /api request with bearer token
    Express->>API: Reverse-proxy request
    API->>API: Validate application JWT and load user
    API->>DB: Execute scoped operation
    DB-->>API: Result
    API-->>Express: JSON, PDF, or API error
    Express-->>UI: Proxied response
    UI-->>User: Render result
```

### Node.js and FastAPI integration

```mermaid
flowchart TB
    Browser[Browser request]
    Node[Express on PORT]
    Static[Production: serve dist/]
    Vite[Development: Vite middleware]
    Proxy[Proxy: /api, /docs, /redoc, /openapi.json]
    Python[FastAPI process on BACKEND_PORT]
    Browser --> Node
    Node --> Static
    Node --> Vite
    Node --> Proxy --> Python
    Python --> Response[HTTP response]
    Response --> Node --> Browser
```

Express starts the Python API as a child process. The proxy retries briefly while FastAPI starts and returns a gateway error if the API remains unavailable.

## Application workflows

### Machine-learning training pipeline

```mermaid
flowchart LR
    CSV[Bundled AMR CSV] --> Clean[Drop incomplete and embedded header rows]
    Clean --> Normalize[Normalize infection and organism labels]
    Normalize --> Dedup[Deduplicate infection, organism, antibiotic]
    Dedup --> X[Features: infection, organism, antibiotic, sensitivity]
    Dedup --> Y[Target: risk bin from resistance percentage]
    X --> Prep[One-hot categorical encoding; impute and scale numeric input]
    Y --> Split[Stratified 80/20 train-test split]
    Prep --> Split
    Split --> CV[5-fold weighted-F1 CV on training partition]
    Split --> Fit[Fit four classifiers and evaluate holdout]
    CV --> Fit
    Fit --> Artifacts[Save model pipelines and models_meta.json]
```

### AMR prediction pipeline

```mermaid
flowchart TD
    Request[AMR/case inputs and selected model] --> Normalize[Normalize infection, organism, antibiotic]
    Normalize --> Lookup[Look up empirical sensitivity/resistance in bundled CSV]
    Lookup --> Lab[Apply supplied lab susceptibility or host-context adjustment]
    Lab --> Pipeline[Selected scikit-learn pipeline]
    Pipeline --> Prob[Four risk-class probabilities and predicted class]
    Lookup --> Rank[Rank candidate antibiotics with dataset values and stewardship heuristics]
    Prob --> Mix[Combine model non-low-risk probability and empirical resistance]
    Mix --> Result[Risk, probabilities, confidence, rationale, rankings]
    Rank --> Result
```

### Patient management workflow

```mermaid
flowchart LR
    Clinician[Authorized user] --> Register[Create patient record]
    Register --> Patient[(Patient)]
    Patient --> Vitals[Record and review vital signs]
    Patient --> Case[Create linked clinical case]
    Case --> Note[Add case notes]
    Case --> Predict[Optional AMR prediction]
    Patient --> Amr[Optional standalone or linked AMR record]
    Patient --> ADR[Optional linked ADR report]
    Patient --> PDF[Generate patient/case PDF]
```

### ADR reporting workflow

```mermaid
flowchart LR
    User[Authorized user] --> Form[Enter suspected drug, reaction, severity, outcome]
    Form --> API[POST /api/adr]
    API --> Scope[Associate report with authenticated creator]
    Scope --> Store[(ADR report)]
    Store --> Review[List/detail/update workflow]
    Store --> PDF[Generate ADR PDF]
    PDF --> Email[Optional email helper]
```

### Firebase authentication and cloud synchronization

```mermaid
sequenceDiagram
    actor User
    participant Client as React client
    participant Firebase as Firebase Auth / Firestore
    participant API as FastAPI
    participant SQL as SQL database
    User->>Client: Choose email or Google sign-in
    Client->>Firebase: Authenticate
    Firebase-->>Client: Firebase ID token
    Client->>API: POST /api/auth/firebase with ID token
    API->>Firebase: Verify account using Firebase Identity Toolkit
    Firebase-->>API: Verified account details
    API-->>Client: Application JWT and user profile
    Client->>Firebase: Read/write permitted owner-scoped cloud documents
    Client->>API: POST /api/auth/sync/hydrate with application JWT
    API->>SQL: Hydrate records for authenticated user
    SQL-->>API: Hydration counts
    API-->>Client: Sync result
```

### Role-based access control

```mermaid
flowchart TD
    Request[Protected API or UI route] --> Auth[Authenticate user]
    Auth --> Role[Read server-side user role]
    Role --> Route[Check route role policy]
    Route --> Owner[Check record owner where applicable]
    Owner -->|allowed| Result[Return scoped data or perform action]
    Route -->|role denied| Deny[403 / restricted UI]
    Owner -->|not owner| Deny
    Auth -->|missing or invalid token| Unauthorized[401]
```

The frontend has a role-to-route matrix and the API uses `require_role` dependencies on protected routers. Individual endpoint access and record ownership checks differ by operation; passing a UI check is not a substitute for API authorization.

### Docker and Render deployment

```mermaid
flowchart LR
    Repo[production-deploy branch] --> Build[Render Docker build]
    Build --> Image[Node 24 image with Python venv]
    Image --> NPM[Install Node dependencies and build Vite assets]
    Image --> Py[Install Python requirements]
    NPM --> Runtime[Express runtime]
    Py --> Runtime
    Runtime -->|PORT, public HTTP| Public[Render service]
    Runtime -->|loopback BACKEND_PORT| FastAPI[FastAPI child process]
    FastAPI --> DB[(Configured database)]
    Public --> Health[/api/health]
```

## Machine-learning methodology

### Data and target construction

The committed CSV has five columns: `Infection`, `Organism`, `Antibiotic`, `Sensitivity (%)`, and `Resistance (%)`. The training code removes rows missing required fields, removes embedded section/header rows, strips `~` and `%` from numeric values, normalizes selected infection/organism labels, and removes duplicate infection/organism/antibiotic combinations.

The saved metadata records **182 cleaned rows**, **145 training rows**, **37 holdout rows**, and four input features. The risk target is generated from `Resistance (%)`:

| Risk class | Resistance percentage used by training code |
|---|---:|
| Low | `< 30%` |
| Medium | `30%` to `< 60%` |
| High | `60%` to `< 85%` |
| Critical | `>= 85%` |

The model inputs are infection type, organism, antibiotic, and sensitivity percentage. Categorical columns use one-hot encoding with unknown values ignored. The numeric sensitivity column uses mean imputation and standard scaling in a scikit-learn pipeline.

**Critical evaluation caveat:** all 182 usable rows in this copy of the dataset have `Sensitivity (%) + Resistance (%) = 100`. Because the target class is binned from resistance and sensitivity is an input, the input contains the exact complementary value from which the target bins can be reconstructed. This is direct target leakage. Consequently, the saved evaluation scores are not valid evidence of generalizable AMR prediction or clinical performance.

No dataset provenance, patient-level independence, external validation cohort, or clinical validation protocol is established by the repository. Treat the dataset and all derived outputs as experimental.

### Training and evaluation procedure

`ml/train.py` uses a stratified 80/20 split with `random_state=42`. For each model it also computes five-fold stratified cross-validation using weighted F1 on the training partition, fits on that partition, and reports accuracy, weighted precision, weighted recall, weighted F1, one-vs-rest ROC-AUC, a confusion matrix, and the cross-validation mean.

The script selects the model by **holdout weighted F1**, not by cross-validation mean. Random Forest, Gradient Boosting, and Decision Tree tie on the stored holdout weighted F1; because the selection check only replaces the current best on a strictly greater value, Random Forest is selected first. The generated `about_model` description says selection was based on cross-validation, but that wording does not match the selection logic in the script.

The following are values recorded in `ml/models_meta.json` from the training run dated **2026-10-30**. The test suite also verified that all four saved models can be selected for an API prediction; the models were not retrained during this documentation work.

| Saved algorithm | Holdout accuracy | Weighted precision | Weighted recall | Weighted F1 | Holdout ROC-AUC (OvR) | 5-fold weighted F1 mean |
|---|---:|---:|---:|---:|---:|---:|
| Random Forest | 0.9730 | 0.9757 | 0.9730 | 0.9718 | 0.9874 | 0.9579 |
| Gradient Boosting | 0.9730 | 0.9757 | 0.9730 | 0.9718 | 1.0000 | 1.0000 |
| Decision Tree | 0.9730 | 0.9757 | 0.9730 | 0.9718 | 0.9643 | 1.0000 |
| Logistic Regression | 0.8649 | 0.8649 | 0.8649 | 0.8638 | 0.9655 | 0.8235 |

These are dataset-split metrics stored in model metadata, **not clinical accuracy estimates**. Their direct target leakage, small holdout size, and unverified dataset provenance prevent meaningful clinical interpretation.

### Implemented algorithms

All four classifiers consume the same four features and use the same preprocessing pipeline.

| Algorithm | Why it is included | Training and prediction behavior | Limitations in this project |
|---|---|---|---|
| Random Forest | Non-linear tree ensemble baseline; can model interactions between encoded categories and sensitivity. | The training script fits 150 trees, max depth 12, balanced-subsample class weights, and a fixed random seed. Inference returns a class and `predict_proba` values. | Small aggregated dataset; class probabilities are not shown to be calibrated. Stored metrics are affected by target leakage. |
| Gradient Boosting | Sequential tree-boosting comparison for a tabular classification task. | The script fits 120 boosting stages with learning rate 0.08, depth 4, and 0.9 subsampling. Inference returns a class and class-probability values. | Same data, target, and leakage constraints; high stored scores do not establish generalization. |
| Decision Tree | A compact tree-based comparison that can represent non-linear splits. | The script uses max depth 6, minimum leaf size 2, balanced class weights, and a fixed random seed. | A small table can produce unstable splits; no independent cohort or explanation validation is supplied. |
| Logistic Regression | Linear classification baseline for comparison with tree methods. | The script uses `max_iter=1000`, `C=2.0`, balanced class weights, one-hot categorical inputs, and scaled sensitivity. | Linear decision boundaries may not capture complex relationships; leakage still applies. |

### AMR prediction behavior

`ml/predict.py` normalizes selected input labels, looks up empirical values in the bundled CSV, and chooses the requested saved model. If sensitivity is not provided, lookup attempts an exact infection/organism/antibiotic match followed by broader averages; the implementation has a 50/50 fallback when no records match. Supplied susceptibility results and selected context flags can adjust the sensitivity passed to the classifier.

The endpoint returns a risk category (`low`, `medium`, `high`, or `critical`), model class probabilities, the predicted-class probability labeled `confidence`, and a combined resistance-probability value. The latter is computed from a weighted blend of the model's non-low-risk probability and the empirical resistance estimate. Candidate drugs are ranked using CSV susceptibility values, model inference, and hand-coded stewardship/context heuristics; some candidates are excluded based on supplied resistance or pregnancy flags.

The displayed `confidence` is the model's `predict_proba` value for its predicted class. It is not demonstrated to be calibrated, and neither confidence nor the ranking is a treatment recommendation validated for a specific patient.

## Database architecture

SQLAlchemy models are created by the FastAPI application. SQLite is the default when `DATABASE_URL` is unset or points to SQLite; the connection enables SQLite WAL mode, a busy timeout, and foreign keys. A non-SQLite `DATABASE_URL` can be used, and `postgres://` is normalized to `postgresql://`.

```mermaid
erDiagram
    USER ||--o{ PATIENT : creates
    USER ||--o{ CASE : creates
    USER ||--o{ AMR_RECORD : creates
    USER ||--o{ ADR_REPORT : creates
    PATIENT ||--o{ CASE : has
    PATIENT ||--o{ AMR_RECORD : linked_to
    PATIENT ||--o{ ADR_REPORT : linked_to
    PATIENT ||--o{ PATIENT_VITAL : records
    CASE ||--o| PREDICTION : has
    CASE ||--o{ CASE_NOTE : has
    AMR_RECORD ||--o{ AMR_SUSCEPTIBILITY : has

    USER {
        int id PK
        string email
        string role
    }
    PATIENT {
        int id PK
        string patient_id UK
        int created_by FK
    }
    CASE {
        int id PK
        int patient_id FK
        int created_by FK
    }
    PREDICTION {
        int id PK
        int case_id FK
        string resistance_risk
    }
    AMR_RECORD {
        int id PK
        int patient_id FK
        int created_by FK
    }
    AMR_SUSCEPTIBILITY {
        int id PK
        int amr_record_id FK
        string susceptibility
    }
    ADR_REPORT {
        int id PK
        int patient_id FK
        int case_id FK
        int created_by FK
    }
    PATIENT_VITAL {
        int id PK
        int patient_id FK
    }
    CASE_NOTE {
        int id PK
        int case_id FK
        int author_id FK
    }
```

Firestore separately contains user profiles and owner-scoped patient, case, AMR, and ADR documents. Firestore is an integration/synchronization path, not the SQLAlchemy database.

## Authentication, authorization, and security

### Verified mechanisms

- Local account passwords are hashed with Werkzeug password-hashing helpers.
- API requests use bearer JWTs signed with HS256; issued tokens expire after seven days. The API resolves the user from the token's user ID.
- Firebase sign-in uses Firebase Authentication in the client. The backend verifies the supplied Firebase ID token through Firebase Identity Toolkit before issuing its own application JWT.
- Protected API routers use role dependencies. Patient, case, ADR, AMR, and related operations also contain record-owner checks or owner-scoped queries; the exact exceptions vary by endpoint.
- Firestore rules begin with a default deny, require verified email for writes, validate allowed document fields, and apply owner/admin checks to the configured collections.
- Production startup requires `SECRET_KEY` to be set. A development fallback exists and must not be used for production.
- Current automated tests cover selected role restrictions, cross-user access attempts, Firebase authentication flows, Firestore rule invariants, and AMR behavior.

### Security status and boundaries

Passing the included tests is not a security certification. Backend role provisioning currently accepts role values from authentication flows, so privileged role grants need to be restricted to an administrator-controlled process and independently reviewed before the application is used with sensitive records. Tests of route permissions do not prove that role assignment itself is safe. The API also configures permissive CORS, which should be restricted to trusted origins for a production deployment.

The client sends prompts to the configured Gemini provider when that integration is enabled. Do not submit identifiable patient details, confidential clinical notes, credentials, or other sensitive information to the public demo or third-party AI services. The repository does not establish a healthcare privacy certification, formal threat model, audit-log program, or production data-retention policy.

## API documentation

The FastAPI application exposes interactive documentation at [`/docs`](https://aarogyax.onrender.com/docs), ReDoc at [`/redoc`](https://aarogyax.onrender.com/redoc), and the OpenAPI schema at [`/openapi.json`](https://aarogyax.onrender.com/openapi.json). Express forwards these paths to FastAPI.

Representative route groups implemented in `backend/routers/`:

| Route group | Purpose |
|---|---|
| `/api/health` | Service, database-query, and ML metadata-file status. |
| `/api/auth` | Local registration/login, Firebase exchange, current-user lookup, and authenticated cloud hydration. |
| `/api/patients` | Patient CRUD and patient vital-sign records. |
| `/api/cases` | Case CRUD, notes, and case PDF. |
| `/api/predict` | Case-oriented AMR prediction. |
| `/api/amr-records` | AMR record CRUD, susceptibility results, history, and optional prediction. |
| `/api/adr` | ADR report CRUD and report PDF. |
| `/api/analytics` | Dashboard, activity, resistance trends, drug usage, and organism frequency. |
| `/api/stewardship`, `/api/reports` | Stewardship summaries, report data, PDF, and email helper routes. |
| `/api/ai`, `/api/ai/chat`, `/api/ai/drug-interactions` | AI assistant and medication-interaction summary endpoints. |
| `/api/ml/info`, `/api/ml/models` | Saved model metadata and model comparison data. |
| `/api/official-docs` | Reference-document metadata and generated PvPI-form PDF endpoint. |

Most clinical routes require an application bearer token. See the OpenAPI document for request schemas, response models, and route-specific access requirements.

## Repository structure

```text
AarogyaX/
├── backend/
│   ├── routers/                 # FastAPI route modules
│   ├── auth.py                  # JWT dependencies and role guard
│   ├── config.py                # Database and environment configuration
│   ├── database.py              # SQLAlchemy engine/session
│   ├── main.py                  # FastAPI app and router registration
│   ├── models.py                # SQLAlchemy entities
│   ├── schemas.py               # API request/response schemas
│   └── pdf_generator.py         # PDF output helpers
├── dataset/
│   └── antimicrobial_resistance_project_-_Organism_to_drug_1775057649552.csv
├── docs/
│   └── screenshots/             # Captured public login and registration pages
├── ml/
│   ├── train.py
│   ├── predict.py
│   ├── models_meta.json
│   └── *.pkl                    # Four serialized scikit-learn pipelines
├── public/                      # Logo and live background assets
├── scripts/
│   └── test.mjs                 # Cross-platform focused test runner
├── src/
│   ├── api/                     # Typed API client and query hooks
│   ├── components/              # Shared UI and patient components
│   ├── hooks/                   # Authentication and application hooks
│   ├── lib/                     # Access, validation, PDF, and domain helpers
│   ├── pages/                   # Login/register and protected feature routes
│   └── services/                # Cloud synchronization and Gmail helpers
├── tests/                       # Python API, auth, AMR, and RBAC tests
├── Dockerfile
├── firestore.rules
├── firestore.rules.test.ts
├── firebase-blueprint.json
├── firebase-applet-config.json
├── server.ts                    # Express static hosting and FastAPI proxy
├── requirements.txt
├── package.json
└── README.md
```

## Local installation

### Prerequisites

- Node.js 24 (the Docker image uses `node:24-bookworm-slim`).
- Python 3.10 or later; the checked local verification environment used Python 3.12.
- Git.
- Optional: a Firebase project for Firebase sign-in/Firestore, a Gemini API key for external AI responses, and SMTP credentials for actual email delivery.

### Windows (PowerShell)

```powershell
git clone https://github.com/daksh-mehra-12/AarogyaX.git
Set-Location AarogyaX
npm ci
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt
npm run dev
```

If PowerShell prevents virtual-environment activation, use the Python executable directly:

```powershell
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

### Linux or macOS

```bash
git clone https://github.com/daksh-mehra-12/AarogyaX.git
cd AarogyaX
npm ci
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements.txt
npm run dev
```

The development server serves the Vite application and starts FastAPI as a child process. The default development ports are Express `3000` and FastAPI `5000`. Visit `http://localhost:3000`; local API documentation is available at `http://localhost:3000/docs`.

To build the frontend bundle, run `npm run build`. To train the four ML pipelines locally, run `python ml/train.py` from the repository root; this rewrites the saved model artifacts and metadata.

## Environment configuration

The application reads process environment variables. The checked-in `.env.example` contains placeholders, but the Node/FastAPI startup does not automatically load a `.env` file. Export variables in the shell or configure them through the hosting provider's environment settings.

| Variable | Purpose |
|---|---|
| `NODE_ENV` | Use `production` for production runtime behavior. |
| `PORT` | Express listening port; the Docker image sets `10000` unless the host supplies one. |
| `BACKEND_PORT` | FastAPI child-process port; Docker sets `5000`. |
| `SECRET_KEY` | Required when `NODE_ENV=production`; use a unique, high-entropy secret. |
| `DATABASE_URL` | Optional SQLAlchemy connection string. Unset/SQLite values use the local SQLite database. |
| `FIREBASE_API_KEY` | Optional backend override used for Firebase account-token verification; the code otherwise reads the applet Firebase configuration. |
| `GEMINI_API_KEY` or `GOOGLE_API_KEY` | Optional key for Gemini assistant and interaction-summary requests. |
| `SMTP_SERVER`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SENDER_EMAIL` | Optional SMTP settings for actual email delivery. |

Example placeholder values only (do not use these as production credentials):

```dotenv
NODE_ENV=development
PORT=3000
BACKEND_PORT=5000
SECRET_KEY=replace_with_a_unique_random_secret
DATABASE_URL=
FIREBASE_API_KEY=replace_with_your_firebase_project_key
GEMINI_API_KEY=replace_with_your_gemini_key
SMTP_SERVER=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=
SENDER_EMAIL=
```

Never commit real secrets, access tokens, private keys, or patient data. Configure Firebase client settings in the Firebase applet configuration only for a project you control; follow Firebase's guidance for web API keys and security rules.

## Docker and Render deployment

The root `Dockerfile` uses Node 24, installs Python and build tools, creates a Python virtual environment, installs root Python requirements and Node dependencies, builds the Vite application, and starts `npm start`. The Express process serves `dist/` and manages the FastAPI child process.

```powershell
docker build -t aarogyax .
docker run --rm -p 10000:10000 `
  -e NODE_ENV=production `
  -e SECRET_KEY=replace_with_a_unique_random_secret `
  aarogyax
```

Configure production secrets as environment variables in Render rather than committing them. The deployed service uses the `production-deploy` branch and Docker. Its public health endpoint is [`https://aarogyax.onrender.com/api/health`](https://aarogyax.onrender.com/api/health).

SQLite is the default database and its file lives with the application. Unless a persistent disk is mounted or an external database is configured through `DATABASE_URL`, local SQLite data should be treated as ephemeral across container replacement or deployment. Use a managed persistent database for durable deployment data; the public demo must not be used to store confidential records.

## Testing and quality assurance

Verification performed on **2026-12-08** from Windows:

| Check | Result |
|---|---|
| TypeScript and Firestore rule tests | 60 passed |
| Python backend tests | 27 passed across cross-user security, dynamic models, RBAC, AMR, and Firebase/cloud-sync auth |
| Total executed tests | **87 passed, 0 failed, 0 skipped** |
| `npm run build` | Passed; Vite reported a large-chunk advisory (largest application chunk about 2.5 MB before gzip). |
| `npm audit` | 0 vulnerabilities reported |
| Live `/api/health` | Healthy service and database response; model metadata file reported present |
| Docker image build | Not rerun: Docker CLI is unavailable in the verification environment. |

For all TypeScript and Firestore-rule tests on Windows, from PowerShell:

```powershell
$testFiles = @(
  (Get-ChildItem .\src -Recurse -File -Filter *.test.ts | ForEach-Object FullName)
  (Resolve-Path .\firestore.rules.test.ts).Path
)
.\node_modules\.bin\tsx.cmd --test $testFiles
```

For the Python backend tests on Windows, after activating the virtual environment:

```powershell
$env:TEST_DB_PATH = Join-Path $env:TEMP ("aarogyax-test-" + [guid]::NewGuid().ToString("N") + ".db")
$env:SECRET_KEY = "test-only-secret-not-for-deployment"
$env:PYTHONPATH = "$PWD\backend;$PWD"
$python = ".\.venv\Scripts\python.exe"
& $python backend\bootstrap_packages.py
@(
  "tests\test_cross_user_security.py",
  "tests\test_dynamic_models.py",
  "tests\test_rbac.py",
  "tests\test_amr_module.py",
  "tests\test_cloud_sync_auth.py"
) | ForEach-Object { & $python $_; if ($LASTEXITCODE -ne 0) { throw "Failed: $_" } }
```

The repository's `npm test` command includes POSIX-specific shell operations and should not be assumed to run unchanged in Windows PowerShell. `scripts/test.mjs` is cross-platform but intentionally covers a smaller focused set; the full counts above came from executing all current TypeScript/Firestore and Python test files.

## Limitations and responsible AI

- **Dataset target leakage:** sensitivity is the exact complement of resistance in every usable row, while resistance defines the target labels. The stored metrics are therefore not evidence of predictive generalization.
- **Dataset size and provenance:** the saved metadata reports 182 cleaned rows. The repository does not establish that they are independent patient observations, representative of a particular hospital, or licensed/validated for clinical use.
- **No clinical validation:** there is no prospective validation, external-site evaluation, calibration study, clinician adjudication, or regulatory clearance documented here.
- **Heuristic recommendations:** candidate-drug rankings combine dataset values, model outputs, and hand-coded heuristics. They are not patient-specific prescribing guidance and must not be used as treatment instructions.
- **Assistant behavior:** the built-in response engine includes static rule-based text. Optional Gemini responses can be generated by an external service. Neither is shown to be clinically validated or reliably grounded to current local protocols.
- **Interaction rules:** the local medication checker uses a finite hard-coded rule list and cannot detect every interaction, contraindication, dose issue, or patient-specific risk.
- **Persistence:** SQLite without a persistent volume or external database may lose data on host/container lifecycle events. The repository does not document a free-tier database durability guarantee.
- **Security maturity:** role provisioning, CORS configuration, privacy handling, deployment secrets, and operational monitoring need further hardening and review before any real clinical use.
- **Public demonstration:** do not upload real or confidential patient information, even if a screen appears to support patient records or cloud synchronization.
- **License:** no repository `LICENSE` file was present when inspected; reuse and redistribution terms are therefore not specified.

## Future work

- Replace the leaked-target dataset setup with provenance-documented, appropriately licensed, de-identified data and a target/features design that avoids leakage.
- Evaluate on patient- and site-separated external cohorts; add calibration, class-specific metrics, uncertainty reporting, and clinical review.
- Harden server-side role provisioning and access policies, restrict CORS, and complete an independent security/privacy review.
- Adopt a durable managed database with explicit backup, retention, access logging, and incident-response policies.
- Add model/data versioning, reproducible training environments, and explainability validated for the intended use.
- Establish privacy boundaries and explicit consent/review before sending any data to third-party AI services.
- Improve frontend code splitting to address the current production bundle-size advisory.

## Author

**Daksh Mehra**
[GitHub profile](https://github.com/daksh-mehra-12) · [AarogyaX repository](https://github.com/daksh-mehra-12/AarogyaX)

## Healthcare disclaimer

AarogyaX is provided for educational, research, and software demonstration purposes only. It is not a medical device or clinically certified diagnostic tool. It must not be used to diagnose, prevent, monitor, or treat a disease, or to select, dose, start, or stop medication. Model predictions, confidence values, drug rankings, interaction results, assistant responses, and generated reports can be incomplete or incorrect. Always rely on qualified healthcare professionals, validated laboratory results, and applicable institutional protocols.

**Never use the public demonstration with real, identifiable, or confidential patient information.**

## License

No license file is currently included in this repository. Do not assume that the source code, dataset, or assets are licensed for reuse; add an appropriate license after confirming ownership and permissions.
