#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"

BACKEND_PID=""
FRONTEND_PID=""

# Load env vars
if [ -f "$ROOT_DIR/.env" ]; then
    set -a
    source "$ROOT_DIR/.env"
    set +a
fi

cleanup() {
    echo ""
    echo "Shutting down..."
    [ -n "$BACKEND_PID" ]  && kill "$BACKEND_PID"  2>/dev/null || true
    [ -n "$FRONTEND_PID" ] && kill "$FRONTEND_PID" 2>/dev/null || true
    wait 2>/dev/null || true
    echo "Done."
}
trap cleanup EXIT INT TERM

# ── PostgreSQL + pgvector ─────────────────────────────────
echo "=== PostgreSQL + pgvector ==="

# Start postgres if not already running (WSL: service, native: pg_ctlcluster)
if ! pg_isready -q 2>/dev/null; then
    echo "  Starting PostgreSQL..."
    if command -v service &>/dev/null; then
        sudo service postgresql start
    elif command -v pg_ctlcluster &>/dev/null; then
        PG_VER=$(pg_lsclusters -h | awk '{print $1}' | head -1)
        PG_CLUSTER=$(pg_lsclusters -h | awk '{print $2}' | head -1)
        sudo pg_ctlcluster "$PG_VER" "$PG_CLUSTER" start
    fi
    sleep 2
fi

if pg_isready -q 2>/dev/null; then
    echo "  ✓ PostgreSQL running"

    # Create DB and enable pgvector if not already done
    DB_NAME="${POSTGRES_DB:-mira_dev}"
    DB_USER="${POSTGRES_USER:-$(whoami)}"

    # Create database if it doesn't exist
    if ! psql -U "$DB_USER" -lqt 2>/dev/null | cut -d\| -f1 | grep -qw "$DB_NAME"; then
        echo "  Creating database '$DB_NAME'..."
        createdb -U "$DB_USER" "$DB_NAME" 2>/dev/null && echo "  ✓ Database '$DB_NAME' created" || echo "  ⊘ Could not create DB (may already exist or need sudo)"
    else
        echo "  ✓ Database '$DB_NAME' exists"
    fi

    # Enable pgvector extension
    psql -U "$DB_USER" -d "$DB_NAME" -c "CREATE EXTENSION IF NOT EXISTS vector;" 2>/dev/null \
        && echo "  ✓ pgvector extension enabled" \
        || echo "  ⊘ pgvector not installed — run: sudo apt install postgresql-16-pgvector"

    # Set DATABASE_URL for backend
    export DATABASE_URL="${DATABASE_URL:-postgresql://$DB_USER@localhost/$DB_NAME}"
    echo "  ✓ DATABASE_URL=$DATABASE_URL"
else
    echo "  ✗ PostgreSQL failed to start"
    echo "    WSL fix: sudo apt install postgresql postgresql-16-pgvector"
    echo "    Then:    sudo service postgresql start"
fi

# ── FastAPI backend ───────────────────────────────────────
echo ""
echo "=== FastAPI backend ==="
if [ -f "$ROOT_DIR/backend/app/main.py" ]; then
    cd "$ROOT_DIR/backend"
    PYTHONPATH=. uvicorn app.main:app --reload --port 8000 &
    BACKEND_PID=$!
    echo "  ✓ Backend started (PID $BACKEND_PID) → http://localhost:8000"
    echo "  ✓ API docs → http://localhost:8000/docs"
else
    echo "  ⊘ backend/app/main.py not found — skipping (Phase 1)"
fi

# ── Next.js frontend ──────────────────────────────────────
echo ""
echo "=== Next.js frontend ==="
if [ -f "$ROOT_DIR/frontend/package.json" ]; then
    cd "$ROOT_DIR/frontend"
    npm run dev &
    FRONTEND_PID=$!
    echo "  ✓ Frontend started (PID $FRONTEND_PID) → http://localhost:3000"
else
    echo "  ⊘ frontend/package.json not found — skipping (Phase 2)"
fi

echo ""
echo "=== Dev environment ready (Ctrl+C to stop) ==="
wait
