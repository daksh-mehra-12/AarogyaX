# AarogyaX

### AI-Powered Healthcare Intelligence System

![React](https://img.shields.io/badge/React-Frontend-61DAFB?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-Language-3178C6?logo=typescript)
![Python](https://img.shields.io/badge/Python-Backend-3776AB?logo=python)
![FastAPI](https://img.shields.io/badge/FastAPI-API-009688?logo=fastapi)
![Firebase](https://img.shields.io/badge/Firebase-Authentication-FFCA28?logo=firebase)
![Docker](https://img.shields.io/badge/Docker-Containerized-2496ED?logo=docker)
![Tests](https://img.shields.io/badge/Tests-66%20Passed-brightgreen)
![Deployment](https://img.shields.io/badge/Deployment-Render-46E3B7)

## Live Demo

**[Launch AarogyaX](https://aarogyax.onrender.com)**

[Backend Health Check](https://aarogyax.onrender.com/api/health)

---

## Overview

AarogyaX is an AI-powered healthcare intelligence platform designed to support antimicrobial resistance prediction, patient management, adverse drug reaction reporting, antimicrobial stewardship and healthcare analytics.

The platform integrates machine learning, secure authentication, clinical information management and AI-assisted decision support within a unified web application.

## Key Features

| Module | Description |
|---|---|
| AMR Prediction | Machine learning-based antimicrobial resistance risk prediction |
| Patient Management | Structured patient records and clinical history |
| ADR Reporting | Adverse drug reaction recording and reporting |
| AI Assistant | Gemini-powered healthcare information assistance |
| Clinical Cases | Case management and clinical observations |
| Analytics | Healthcare and antimicrobial resistance analytics |
| Stewardship | Antimicrobial stewardship management |
| PDF Reports | Downloadable patient and clinical reports |
| Authentication | Email/password and Google authentication |
| Cloud Sync | Firebase-based data synchronization |
| RBAC | Role-based access control |
| Medication Interactions | Drug interaction information and alerts |
| Vital Signs | Patient vital signs tracking and visualization |

## Technology Stack

### Frontend

- React
- TypeScript
- Vite
- Tailwind CSS
- Shadcn UI

### Backend

- Python
- FastAPI
- Node.js
- Express.js
- SQLAlchemy

### Machine Learning

- Scikit-learn
- Pandas
- NumPy
- Random Forest
- Gradient Boosting
- Decision Tree
- Logistic Regression

### Authentication and Storage

- Firebase Authentication
- Google OAuth
- JWT Authentication
- SQLite
- Cloud Firestore

### Deployment

- Docker
- Render
- GitHub

## System Architecture

```mermaid
flowchart TD
    A[User] --> B[React Frontend]
    B --> C[Node.js Express Server]
    B --> D[Firebase Authentication]
    B --> E[Cloud Firestore]
    C --> F[FastAPI Backend]
    F --> G[SQLite Database]
    F --> H[Machine Learning Models]
    C --> I[Gemini AI Services]
    F --> J[PDF Reports]
    H --> K[AMR Risk Prediction]
```

## Machine Learning Models

| Algorithm | Purpose |
|---|---|
| Random Forest | AMR risk classification |
| Gradient Boosting | Ensemble-based prediction |
| Decision Tree | Tree-based classification |
| Logistic Regression | Statistical classification baseline |

The models use antimicrobial resistance dataset information for prediction and research-oriented decision support.

## Project Structure

```text
AarogyaX/
|-- backend/
|   |-- routers/
|   |-- main.py
|   |-- auth.py
|   |-- database.py
|   |-- models.py
|   |-- schemas.py
|   |-- config.py
|   `-- pdf_generator.py
|-- src/
|   |-- api/
|   |-- components/
|   |-- hooks/
|   |-- lib/
|   |-- pages/
|   `-- services/
|-- ml/
|   |-- train.py
|   |-- predict.py
|   `-- Trained ML models
|-- dataset/
|-- public/
|-- tests/
|-- server.ts
|-- Dockerfile
|-- requirements.txt
|-- package.json
|-- package-lock.json
`-- README.md
```

## Local Installation

### Prerequisites

- Node.js 24
- Python 3.11 or 3.12
- Git
- Firebase project
- Gemini API key for AI features

### Clone Repository

```bash
git clone https://github.com/daksh-mehra-12/AarogyaX.git
cd AarogyaX
```

### Install Dependencies

```bash
npm ci
python -m venv .venv
```

### Activate Python Environment

Windows:

```powershell
.\.venv\Scripts\Activate.ps1
```

Linux or macOS:

```bash
source .venv/bin/activate
```

### Install Backend Dependencies

```bash
python -m pip install -r requirements.txt
```

### Environment Configuration

Create a local environment configuration using `.env.example` as a reference.

Configure Firebase authentication, application secrets and Gemini credentials as required.

Never commit private API keys or production credentials.

### Run Application

```bash
npm run dev
```

### Production Build

```bash
npm run build
```

### Docker Deployment

```bash
docker build -t aarogyax .
```

Create a private `.env` file containing the required runtime secrets, then run:

```bash
docker run --env-file .env -p 10000:10000 aarogyax
```

## Testing and Quality

The December 7, 2026 production verification recorded:

| Verification | Result |
|---|---|
| Frontend tests | 39 passed |
| Backend tests | 27 passed |
| Total executed tests | 66 passed |
| NPM audit | 0 reported vulnerabilities |
| Production build | Passed |

Security-related tests cover cross-user access restrictions, role-based authorization and authentication flows.

## Deployment

AarogyaX is deployed on Render using a Docker-based architecture integrating the frontend, Node.js server and Python backend.

Production branch: `production-deploy`

Live application: https://aarogyax.onrender.com

## Future Enhancements

- Persistent production database infrastructure
- Expanded clinical validation
- Advanced model explainability
- Performance optimization
- Comprehensive security monitoring

## Disclaimer

AarogyaX is an educational and research-oriented healthcare technology project. It is not a medically certified diagnostic system and must not replace professional medical judgment.

The public deployment is intended for demonstration purposes. Do not enter real or confidential patient information.

## Author

**Daksh Mehra**

B.Tech - Artificial Intelligence and Data Science

[GitHub Profile](https://github.com/daksh-mehra-12)

---

Built using Artificial Intelligence, Machine Learning and Full Stack Development.