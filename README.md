# Mira — AI Beauty Consultant

Mira is an AI-powered beauty consultant that combines **Perfect Corp's** virtual try-on APIs with **TrueFoundry's** AI gateway to deliver personalized beauty recommendations through natural conversation.

Upload a selfie → chat with Mira → get skin analysis, product recommendations, virtual try-ons (makeup, clothing, hairstyles) → save favorites to a Look Card PDF.

## Live demo

**[https://mira-lilac-ten.vercel.app/](https://mira-lilac-ten.vercel.app/)** — deployed frontend on Vercel.

---

## Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend (Next.js 16 + React 19)"]
        Landing["Landing Page<br/>/"]
        Chat["Chat UI<br/>/chat"]
        Upload["Photo Upload"]
        Carousel["Try-On Carousel"]
        LookCard["Look Card Panel"]
    end

    subgraph Server["Backend (FastAPI)"]
        API["REST + SSE API"]
        Agent["LangGraph Agent"]
        Tools["Agent Tools"]
        PDFGen["PDF Generator<br/>(ReportLab)"]
    end

    subgraph External["External Services"]
        TF["TrueFoundry Gateway<br/>LLM + Embeddings"]
        PC["Perfect Corp API<br/>VTO + Skin Analysis"]
        PG["PostgreSQL + pgvector<br/>Sessions + Products"]
    end

    Chat -->|SSE /api/chat| API
    Upload -->|POST /api/upload| API
    LookCard -->|POST /api/look-card| PDFGen

    API --> Agent
    Agent --> Tools
    Tools --> TF
    Tools --> PC
    Tools --> PG
    Agent -->|checkpoints| PG
```

## Agent Flow

```mermaid
stateDiagram-v2
    [*] --> PhotoUpload: User uploads selfie
    PhotoUpload --> AgentStart: Auto-triggers conversation
    AgentStart --> BeautyAnalysis: analyze_beauty_profile()
    
    BeautyAnalysis --> Recommendation: Agent recommends looks
    Recommendation --> TryOn: User requests try-on
    
    state TryOn {
        [*] --> Makeup: try_on_makeup()
        [*] --> Clothing: try_on_clothes()
        [*] --> Hairstyle: try_on_hairstyle()
    }
    
    TryOn --> SaveToLookCard: User approves
    TryOn --> Recommendation: Try another
    SaveToLookCard --> Recommendation: Continue exploring
    SaveToLookCard --> DownloadPDF: User downloads Look Card
    DownloadPDF --> [*]
```

## Perfect Corp Integration

```mermaid
sequenceDiagram
    participant Agent as LangGraph Agent
    participant PC as Perfect Corp API
    participant S3 as Perfect Corp S3

    Agent->>PC: POST /register (image metadata)
    PC-->>Agent: upload_url + file_id
    Agent->>S3: PUT image bytes
    S3-->>Agent: 200 OK
    Agent->>PC: POST /submit-task (file_id + feature)
    PC-->>Agent: task_id
    
    loop Poll until complete
        Agent->>PC: GET /task-status/{task_id}
        PC-->>Agent: status + result_url
    end
    
    Note over Agent,PC: Features: skin-analysis, skin-tone,<br/>face-analysis, makeup-vto,<br/>cloth-v3, hair-style
```

## TrueFoundry Integration

```mermaid
flowchart LR
    subgraph TF["TrueFoundry AI Gateway"]
        direction TB
        Primary["DeepSeek V4 Pro<br/>(nebius-endpoint)"]
        Fallback1["Mistral Large 3<br/>(nvidia-endpoint)"]
        Fallback2["Gemini 3.1 Flash Lite<br/>(google-gemini)"]
        Embed["Gemini Embedding 2<br/>(1536 dims)"]
    end

    Agent["LangGraph Agent"] -->|Chat Completion| Primary
    Primary -.->|fallback| Fallback1
    Fallback1 -.->|fallback| Fallback2
    
    Search["Product Search"] -->|Embed Query| Embed
    Embed --> PGVector["pgvector<br/>cosine similarity"]
```

## Data Model

```mermaid
erDiagram
    SESSION ||--o{ MESSAGE : contains
    SESSION ||--o{ TRYON_RESULT : generates
    SESSION ||--o{ LOOK_CARD_ITEM : saves
    SESSION {
        uuid session_id PK
        string user_image_url
        json beauty_profile
    }
    TRYON_RESULT {
        string type
        string before_url
        string after_url
        json metadata
    }
    LOOK_CARD_ITEM {
        string name
        string category
        string image_url
        json details
    }
    PRODUCTS {
        serial id PK
        string name
        string brand
        string category
        float price
        string description
        vector embedding
    }
```

---

## Prerequisites

- Python 3.13+
- Node.js 18+
- PostgreSQL 16 with **pgvector** extension
- API keys for Perfect Corp and TrueFoundry

## Environment Setup

```bash
cd devweek_28may/Mira
cp .env.example .env
```

Fill in `.env`:

| Variable | Purpose |
|---|---|
| `PERFECT_CORP_API_KEY` | Perfect Corp bearer token |
| `TRUEFOUNDRY_GATEWAY_URL` | TrueFoundry AI gateway URL |
| `TRUEFOUNDRY_API_KEY` | TrueFoundry auth key |
| `DATABASE_URL` | PostgreSQL connection string |
| `POSTGRES_DB` | Database name (default: `mira_dev`) |

## Quick Start (One Command)

```bash
# First time: install Postgres + pgvector
./scripts/setup_db.sh

# Start everything (Postgres + backend :8000 + frontend :3000)
./scripts/dev.sh
```

## Manual Setup

### 1. Database

```bash
# Create DB and enable pgvector
createdb mira_dev
psql -d mira_dev -c "CREATE EXTENSION IF NOT EXISTS vector;"
psql -d mira_dev -f scripts/init_schema.sql

# Optional: seed product catalog (~240 products)
python scripts/seed_catalog.py
```

### 2. Backend

```bash
cd backend
pip install -r requirements.txt
# Additional deps needed:
pip install psycopg psycopg2-binary langgraph-checkpoint-postgres reportlab aiohttp

PYTHONPATH=. uvicorn app.main:app --reload --port 8000
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
# Open http://localhost:3000
```

## Testing

```bash
# End-to-end agent smoke test
python scripts/test_agent.py

# Perfect Corp API connectivity
cd backend && PYTHONPATH=. python -m tests.test_perfect_corp

# TrueFoundry gateway connectivity
cd backend && PYTHONPATH=. python -m tests.test_truefoundry

# VTO unit tests
cd backend && python scripts/smoke_test_vto.py

# TrueFoundry fallback resilience (chaos proxy)
cd backend && python scripts/chaos_test.py
```

## API Endpoints

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/chat` | POST | SSE streaming chat with agent |
| `/api/session/{id}` | GET | Restore persisted session |
| `/api/upload` | POST | Multipart image upload |
| `/api/look-card` | POST | Generate Look Card PDF |
| `/uploads/{file}` | GET | Serve uploaded images |
| `/health` | GET | Health check |
| `/docs` | GET | OpenAPI docs |

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16, React 19, Tailwind CSS 4 |
| Backend | FastAPI, Uvicorn |
| Agent | LangGraph, LangChain |
| LLM | TrueFoundry Gateway (multi-model fallback) |
| Vision/VTO | Perfect Corp S2S API |
| Search | pgvector + TrueFoundry embeddings |
| Persistence | PostgreSQL 16 |
| PDF | ReportLab |
| CI | GitHub Actions |
