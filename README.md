# EntitleFlow

**Submission Readiness Platform for Real Estate Development Entitlements**

EntitleFlow prevents costly project delays by ensuring entitlement submission packages are fully complete, organized, and compliant before they are filed with a city or regulatory agency.

## Core Workflow

1. **Create a Project** — Name, location, and project type (multifamily, commercial, etc.)
2. **Upload Files** — Drag-and-drop submission documents. The system auto-categorizes them into Plans, Reports, Legal, Studies, and detects duplicates/version conflicts.
3. **Run Readiness Scan** — Get a comprehensive report:
   - **Submission Readiness Score** (0–100) based on document completeness
   - **Document Checklist** with status indicators (complete / missing / needs review)
   - **Compliance Risk Scan** comparing documents against municipal codes with citations and confidence levels

## Tech Stack

| Layer     | Technology                           |
| --------- | ------------------------------------ |
| Frontend  | Next.js 14, React 18, TailwindCSS   |
| Backend   | Python FastAPI                       |
| Database  | PostgreSQL                           |
| AI/RAG    | LangChain, FAISS, OpenAI Embeddings |
| PDF       | pdfplumber                           |

## Quick Start

### Prerequisites

- Python 3.11+
- Node.js 18+
- PostgreSQL 14+ (or Docker)

### 1. Start the Database

```bash
docker compose up -d
```

Or use an existing PostgreSQL instance and update `DATABASE_URL` in `backend/.env`.

### 2. Backend Setup

```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env with your settings (DATABASE_URL, optional OPENAI_API_KEY)

# Initialize database tables
python init_db.py

# Start the API server
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000.

### AI Configuration

The compliance scanner works in two modes:

- **With OpenAI API key**: Uses semantic search (FAISS + embeddings) for more accurate compliance matching
- **Without API key**: Falls back to keyword-based matching — still functional, just less nuanced

Set `OPENAI_API_KEY` in `backend/.env` to enable AI mode.

## API Endpoints

| Method | Endpoint                          | Description                |
| ------ | --------------------------------- | -------------------------- |
| GET    | `/api/projects`                   | List all projects          |
| POST   | `/api/projects`                   | Create a project           |
| GET    | `/api/projects/:id`               | Get project with all data  |
| DELETE | `/api/projects/:id`               | Delete a project           |
| POST   | `/api/projects/:id/files`         | Upload files               |
| GET    | `/api/projects/:id/files`         | List project files         |
| DELETE | `/api/projects/:id/files/:fileId` | Delete a file              |
| POST   | `/api/projects/:id/scan`          | Run readiness scan         |
| GET    | `/api/health`                     | Health check               |

## Data Model

```
Projects
├── id, name, location_city, location_state, project_type, readiness_score
│
├── ProjectFiles
│   └── id, filename, category, version, is_duplicate, file_hash, extracted_text
│
├── ChecklistItems
│   └── id, requirement_name, category, status (complete/missing/needs_review)
│
└── ComplianceFindings
    └── id, issue, citation, document_reference, confidence, severity
```

## Project Structure

```
entitleflow/
├── backend/
│   ├── app/
│   │   ├── api/            # FastAPI route handlers
│   │   │   ├── projects.py
│   │   │   ├── files.py
│   │   │   └── scan.py
│   │   ├── data/           # Municipal code database
│   │   ├── models/         # SQLAlchemy models
│   │   ├── schemas/        # Pydantic schemas
│   │   ├── services/       # Business logic
│   │   │   ├── checklist.py          # Readiness scoring
│   │   │   ├── compliance_scanner.py # RAG compliance engine
│   │   │   ├── file_organizer.py     # File categorization
│   │   │   └── pdf_extractor.py      # PDF text extraction
│   │   ├── config.py
│   │   ├── database.py
│   │   └── main.py
│   ├── requirements.txt
│   └── init_db.py
├── frontend/
│   ├── src/
│   │   ├── app/            # Next.js pages
│   │   ├── components/     # React components
│   │   └── lib/            # API client
│   ├── package.json
│   └── tailwind.config.ts
├── docker-compose.yml
└── README.md
```
