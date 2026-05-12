import os
import asyncio
import hashlib
import time
import re
import io
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Annotated
from dotenv import load_dotenv

# Disable CocoIndex telemetry
os.environ["DO_NOT_TRACK"] = "1"
os.environ["SCARF_NO_ANALYTICS"] = "true"
os.environ.setdefault("RUST_LOG", "info,cocoindex_core::telemetry=off")

import asyncpg
import numpy as np
import cocoindex as coco
from cocoindex.connectors import localfs, postgres
from cocoindex.connectors.postgres import TableSchema, PgType
from cocoindex.ops.text import RecursiveSplitter
from openai import AsyncOpenAI
from pypdf import PdfReader

# pgvector text wire-format encoder: list[float] -> "[x,y,z,...]"
def _encode_vector(v: list[float]) -> str:
    return "[" + ",".join(map(str, v)) + "]"

# Load environment variables from the root .env
_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(dotenv_path=os.path.join(_SCRIPT_DIR, "../../.env"))

POSTGRES_URL = os.getenv("POSTGRES_URL", "postgresql://user:pass@localhost:5432/agentix")
API_KEY = os.getenv("LLM__API_KEY", "dummy")
API_BASE = os.getenv("LLM__API_BASE")

EMBEDDING_MODEL = "bge-m3"  # proxy-allowed model; 1024-dimensional dense embeddings
EMBEDDING_DIM = 1024

# Initialize OpenAI-compatible client pointing at the internal proxy
client = AsyncOpenAI(api_key=API_KEY, base_url=API_BASE)

# Global context key for the asyncpg pool
db_ctx_key = coco.ContextKey("db")

_splitter = RecursiveSplitter()


@dataclass
class DocumentChunk:
    """One indexed chunk stored in PGVector."""
    file_path:  Annotated[str,        PgType("text")]
    chunk_hash: Annotated[str,        PgType("text")]   # sha256[:16] of chunk text
    content:    Annotated[str,        PgType("text")]
    embedding:  Annotated[list[float], PgType(f"vector({EMBEDDING_DIM})", _encode_vector)]
    created_at: Annotated[datetime,   PgType("timestamptz")]
    valid_from: Annotated[datetime,   PgType("timestamptz")]


async def get_embedding(text: str) -> list[float]:
    try:
        response = await client.embeddings.create(input=text, model=EMBEDDING_MODEL)
        return response.data[0].embedding
    except Exception as e:
        print(f"⚠️  Embedding error: {e}")
        return [0.0] * EMBEDDING_DIM


async def extract_text(file) -> str:
    path = str(file.file_path)
    content = await file.read()
    if path.endswith(".pdf"):
        reader = PdfReader(io.BytesIO(content))
        return "\n".join(page.extract_text() for page in reader.pages if page.extract_text())
    return content.decode("utf-8", errors="ignore")


def extract_valid_from(filename: str) -> datetime:
    """Extract a date from the filename, or fall back to now."""
    match = re.search(r"(20\d{2})(0[1-9]|1[0-2])([0-3]\d)?", filename)
    if match:
        year, month = int(match.group(1)), int(match.group(2))
        day = int(match.group(3)) if match.group(3) else 1
        return datetime(year, month, day, tzinfo=timezone.utc)
    return datetime.now(timezone.utc)


@coco.lifespan
async def setup_db(env: coco.EnvironmentBuilder):
    pool = await asyncpg.create_pool(POSTGRES_URL)
    env.provide(db_ctx_key, pool)
    yield
    await pool.close()


@coco.fn
async def index_file(file, table):
    path = str(file.file_path)
    print(f"Indexing: {path}")
    text_content = await extract_text(file)

    filename = os.path.basename(path)
    created_at = datetime.now(timezone.utc)
    valid_from = extract_valid_from(filename)

    for chunk in _splitter.split(text_content, chunk_size=1000):
        if not chunk.text.strip():
            continue
        chunk_hash = hashlib.sha256(chunk.text.encode()).hexdigest()[:16]
        emb = await get_embedding(chunk.text)
        table.declare_row(
            row=DocumentChunk(
                file_path=path,
                chunk_hash=chunk_hash,
                content=chunk.text,
                embedding=emb,
                created_at=created_at,
                valid_from=valid_from,
            )
        )


@coco.fn
async def main(src):
    # Derive schema directly from the dataclass (PgType annotations on each field)
    table_schema = await TableSchema.from_class(
        DocumentChunk,
        primary_key=["file_path", "chunk_hash"],
    )
    table = await postgres.mount_table_target(
        db_ctx_key,
        table_name="document_chunks",
        table_schema=table_schema,
    )
    table.declare_vector_index(column="embedding", metric="cosine", method="hnsw")
    await coco.mount_each(index_file, localfs.walk_dir(src).items(), table)


if __name__ == "__main__":
    import sys
    once = "--once" in sys.argv

    print("[CocoIndex] Starting Enterprise Ingestion Pipeline...")
    _script_dir = os.path.dirname(os.path.abspath(__file__))
    target_dir = os.path.normpath(os.path.join(_script_dir, "../../data/Knowledge_base"))
    os.environ["COCOINDEX_DB"] = os.path.normpath(os.path.join(_script_dir, "../../.cocoindex.db"))

    print(f"Watching: {target_dir}")

    app_config = coco.AppConfig(name="knowledge_base_indexer")
    app = coco.App(app_config, main, src=target_dir)

    try:
        app.update_blocking()
        print("[CocoIndex] Indexing complete.")
        if not once:
            while True:
                time.sleep(5)
                app.update_blocking()
    except KeyboardInterrupt:
        print("\n[CocoIndex] Shutting down.")
