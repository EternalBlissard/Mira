#!/usr/bin/env bash
# One-time setup: install PostgreSQL 16 + pgvector on WSL/Ubuntu
set -euo pipefail

echo "=== Installing PostgreSQL 16 + pgvector ==="

# Add PostgreSQL apt repo if not present
if ! grep -q "apt.postgresql.org" /etc/apt/sources.list.d/*.list 2>/dev/null; then
    sudo apt install -y curl ca-certificates
    sudo install -d /usr/share/postgresql-common/pgdg
    sudo curl -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc --fail \
        https://www.postgresql.org/media/keys/ACCC4CF8.asc
    sudo sh -c 'echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] \
        https://apt.postgresql.org/pub/repos/apt $(lsb_release -cs)-pgdg main" \
        > /etc/apt/sources.list.d/pgdg.list'
    sudo apt update
fi

sudo apt install -y postgresql-16 postgresql-16-pgvector

# Start postgres
sudo service postgresql start

# Create dev database
DB_NAME="${POSTGRES_DB:-mira_dev}"
DB_USER="$(whoami)"

sudo -u postgres createuser --superuser "$DB_USER" 2>/dev/null || echo "User '$DB_USER' already exists"
createdb "$DB_NAME" 2>/dev/null || echo "Database '$DB_NAME' already exists"
psql -d "$DB_NAME" -c "CREATE EXTENSION IF NOT EXISTS vector;"

echo ""
echo "=== Setup complete ==="
echo "DATABASE_URL=postgresql://$DB_USER@localhost/$DB_NAME"
echo ""
echo "Add this to your .env:"
echo "  POSTGRES_DB=$DB_NAME"
echo "  DATABASE_URL=postgresql://$DB_USER@localhost/$DB_NAME"
