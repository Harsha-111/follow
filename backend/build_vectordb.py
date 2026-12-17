import argparse
import re
from pathlib import Path
from typing import Dict, List

import chromadb
from chromadb.utils import embedding_functions
import pymupdf

ROOT_DIR = Path(__file__).resolve().parent.parent
CHROMA_DIR = ROOT_DIR / "chroma_db"
COLLECTION_NAME = "options_trading_books"

DEFAULT_BOOKS = [
    {
        "path": "/Users/anilkumar/Downloads/Option Volatility and Pricing_ Advanced Trading Strategies and Techniques ( PDFDrive ).pdf",
        "book_id": "natenberg_ovp",
        "title": "Option Volatility and Pricing: Advanced Trading Strategies and Techniques",
        "author": "Sheldon Natenberg",
        "currency_source": "USD",
    },
    {
        "path": "/Users/anilkumar/Downloads/Best Option Trading Strategies for Indian Market Your handbook for Option trading strategies with plenty of case studies and\u2026 (Moonmoon Biswas [Biswas, Moonmoon]) (z-library.sk, 1lib.sk, z-lib.sk).pdf",
        "book_id": "biswas_indian_options",
        "title": "Best Option Trading Strategies for Indian Market",
        "author": "Moonmoon Biswas",
        "currency_source": "INR",
    },
]


def clean_text(text: str) -> str:
    text = text.replace("\x00", " ")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def chunk_page_text(
    text: str, chunk_size: int = 1350, overlap: int = 220
) -> List[str]:
    if not text:
        return []
    if len(text) <= chunk_size:
        return [text]
    chunks: List[str] = []
    start = 0
    while start < len(text):
        end = min(start + chunk_size, len(text))
        if end < len(text):
            split_pos = text.rfind("\n", start + chunk_size // 2, end)
            if split_pos == -1:
                split_pos = text.rfind(". ", start + chunk_size // 2, end)
            if split_pos != -1 and split_pos > start:
                end = split_pos + 1
        chunk = text[start:end].strip()
        if len(chunk) >= 60:
            chunks.append(chunk)
        if end >= len(text):
            break
        start = max(end - overlap, start + 1)
    return chunks


def extract_book_chunks(book: Dict[str, str]) -> List[Dict]:
    pdf_path = Path(book["path"])
    if not pdf_path.exists():
        print(f"[WARN] Book not found: {pdf_path}")
        return []

    doc = pymupdf.open(str(pdf_path))
    records: List[Dict] = []
    print(f"[PDF] Reading '{book['title']}' ({len(doc)} pages)...")

    for page_idx in range(len(doc)):
        page_num = page_idx + 1
        raw_text = doc[page_idx].get_text("text") or ""
        cleaned = clean_text(raw_text)
        if len(cleaned) < 40:
            continue
        page_chunks = chunk_page_text(cleaned)
        for chunk_idx, chunk in enumerate(page_chunks):
            records.append(
                {
                    "id": f"{book['book_id']}_p{page_num}_c{chunk_idx}",
                    "text": chunk,
                    "metadata": {
                        "book_id": book["book_id"],
                        "book_title": book["title"],
                        "author": book["author"],
                        "currency_source": book["currency_source"],
                        "page": page_num,
                        "chunk_index": chunk_idx,
                    },
                }
            )
    doc.close()
    print(f"[PDF] Extracted {len(records)} text chunks from '{book['title']}'.")
    return records


def build_vector_db(rebuild: bool = False) -> None:
    CHROMA_DIR.mkdir(parents=True, exist_ok=True)
    chroma_client = chromadb.PersistentClient(path=str(CHROMA_DIR))
    embed_fn = embedding_functions.DefaultEmbeddingFunction()

    if rebuild:
        try:
            chroma_client.delete_collection(COLLECTION_NAME)
            print(f"[CHROMA] Deleted existing collection '{COLLECTION_NAME}'.")
        except Exception:
            pass

    collection = chroma_client.get_or_create_collection(
        name=COLLECTION_NAME,
        embedding_function=embed_fn,
        metadata={"hnsw:space": "cosine"},
    )

    existing_count = collection.count()
    if existing_count > 0 and not rebuild:
        print(
            f"[CHROMA] Collection '{COLLECTION_NAME}' already contains {existing_count} vectors. Use --rebuild to re-index."
        )
        return

    all_records: List[Dict] = []
    for book in DEFAULT_BOOKS:
        all_records.extend(extract_book_chunks(book))

    if not all_records:
        raise RuntimeError("No chunks extracted from any PDF book.")

    batch_size = 100
    total = len(all_records)
    print(f"[CHROMA] Embedding and indexing {total} chunks into {CHROMA_DIR}...")

    for start in range(0, total, batch_size):
        batch = all_records[start : start + batch_size]
        collection.upsert(
            ids=[r["id"] for r in batch],
            documents=[r["text"] for r in batch],
            metadatas=[r["metadata"] for r in batch],
        )
        done = min(start + batch_size, total)
        if done % 300 == 0 or done == total:
            print(f"[CHROMA] Indexed {done}/{total} chunks ({done * 100 // total}%)")

    print(
        f"[CHROMA] Done! Persistent vector DB ready at {CHROMA_DIR} with {collection.count()} chunks."
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Build ChromaDB vector store from option books.")
    parser.add_argument("--rebuild", action="store_true", help="Drop and rebuild ChromaDB collection.")
    args = parser.parse_args()
    build_vector_db(rebuild=args.rebuild)
