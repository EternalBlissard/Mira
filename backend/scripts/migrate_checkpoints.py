#!/usr/bin/env python3
"""Creates the langgraph checkpoint tables in the Mira dev DB.

This is a convenience script — init_graph() also calls setup() on startup,
so running this manually before first boot is optional but useful to verify
connectivity before starting the server.
"""
import asyncio
import os
import sys

from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), "..", "..", ".env"))

import psycopg
from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver


async def main() -> None:
    db_url = os.environ.get("DATABASE_URL", "postgresql:///mira_dev")
    print(f"Connecting to: {db_url}")
    conn = await psycopg.AsyncConnection.connect(db_url, autocommit=True)
    saver = AsyncPostgresSaver(conn)
    await saver.setup()
    await conn.close()
    print("Done. langgraph checkpoint tables created (or already existed).")


if __name__ == "__main__":
    asyncio.run(main())
