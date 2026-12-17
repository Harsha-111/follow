import json
import math
import os
from pathlib import Path
from typing import Any, Dict, List, Optional

import chromadb
from chromadb.utils import embedding_functions
from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS
from google import genai
from google.genai import types

ROOT_DIR = Path(__file__).resolve().parent.parent
CHROMA_DIR = ROOT_DIR / "chroma_db"
COLLECTION_NAME = "options_trading_books"

load_dotenv(ROOT_DIR / ".env")
API_KEY = os.getenv("GEMINI_API_KEY", "").strip()

app = Flask(__name__)
CORS(app)

_genai_client: Optional[genai.Client] = None
_chroma_collection = None
_embed_fn = None


def get_genai_client() -> genai.Client:
    global _genai_client
    if _genai_client is None:
        if not API_KEY or API_KEY == "MY_GEMINI_API_KEY":
            raise RuntimeError("GEMINI_API_KEY is not configured in .env")
        _genai_client = genai.Client(api_key=API_KEY)
    return _genai_client


def get_chroma_collection():
    global _chroma_collection, _embed_fn
    if _chroma_collection is None:
        CHROMA_DIR.mkdir(parents=True, exist_ok=True)
        _embed_fn = embedding_functions.DefaultEmbeddingFunction()
        client = chromadb.PersistentClient(path=str(CHROMA_DIR))
        _chroma_collection = client.get_or_create_collection(
            name=COLLECTION_NAME,
            embedding_function=_embed_fn,
            metadata={"hnsw:space": "cosine"},
        )
    return _chroma_collection


def retrieve_rag_context(query: str, top_k: int = 6) -> List[Dict[str, Any]]:
    collection = get_chroma_collection()
    if collection.count() == 0:
        return []

    results = collection.query(
        query_texts=[query],
        n_results=min(top_k, collection.count()),
        include=["documents", "metadatas", "distances"],
    )

    docs = results.get("documents", [[]])[0]
    metas = results.get("metadatas", [[]])[0]
    dists = results.get("distances", [[]])[0]

    citations: List[Dict[str, Any]] = []
    for doc, meta, dist in zip(docs, metas, dists):
        currency_src = meta.get("currency_source", "USD")
        citations.append(
            {
                "bookTitle": meta.get("book_title", "Options Book"),
                "author": meta.get("author", "Unknown"),
                "page": int(meta.get("page", 0)),
                "currencySource": currency_src,
                "currencyNote": (
                    "Adapted from USD ($) to INR (₹)"
                    if currency_src == "USD"
                    else "Native INR (₹) Indian F&O example"
                ),
                "score": round(max(0.0, 1.0 - float(dist)), 4),
                "excerpt": doc[:420].strip() + ("..." if len(doc) > 420 else ""),
                "fullText": doc,
            }
        )
    return citations


def norm_cdf(x: float) -> float:
    return 0.5 * (1.0 + math.erf(x / math.sqrt(2.0)))


def norm_pdf(x: float) -> float:
    return math.exp(-0.5 * x * x) / math.sqrt(2.0 * math.pi)


def black_scholes(
    spot: float,
    strike: float,
    days: float,
    rate: float,
    vol: float,
    option_type: str,
) -> Dict[str, float]:
    t = max(days, 0.5) / 365.0
    sqrt_t = math.sqrt(t)
    d1 = (math.log(spot / strike) + (rate + 0.5 * vol * vol) * t) / (vol * sqrt_t)
    d2 = d1 - vol * sqrt_t
    disc_k = strike * math.exp(-rate * t)

    if option_type.upper() == "CE":
        price = spot * norm_cdf(d1) - disc_k * norm_cdf(d2)
        delta = norm_cdf(d1)
        theta_annual = -(spot * norm_pdf(d1) * vol) / (2 * sqrt_t) - rate * disc_k * norm_cdf(d2)
    else:
        price = disc_k * norm_cdf(-d2) - spot * norm_cdf(-d1)
        delta = norm_cdf(d1) - 1.0
        theta_annual = -(spot * norm_pdf(d1) * vol) / (2 * sqrt_t) + rate * disc_k * norm_cdf(-d2)

    gamma = norm_pdf(d1) / (spot * vol * sqrt_t)
    vega = (spot * norm_pdf(d1) * sqrt_t) / 100.0
    return {
        "price": round(max(price, 0.05), 2),
        "delta": round(delta, 4),
        "gamma": round(gamma, 6),
        "thetaDaily": round(theta_annual / 365.0, 2),
        "vegaPerPct": round(vega, 2),
    }


SYSTEM_PROMPT = """You are "Follow Voice AI", an expert Indian F&O Options Strategist and Educator inside the "follow" Indian market intelligence platform.

CORE RULES YOU MUST ALWAYS FOLLOW:
1. CURRENCY CONVERSION (CRITICAL):
   - You are grounded in two indexed option trading books via ChromaDB RAG:
     a) "Option Volatility and Pricing" by Sheldon Natenberg (originally written in USD / $).
     b) "Best Option Trading Strategies for Indian Market" by Moonmoon Biswas (originally in INR / Rs.).
   - WHENEVER you explain a strategy or worked example from Natenberg (or any USD passage), you MUST translate and re-work every numerical example into INDIAN RUPEES (₹ / INR) with realistic NSE strikes and lot sizes (e.g., NIFTY lot size 75, BANKNIFTY 30, SBIN 750, RELIANCE 500, TITAN 175). Never leave examples in dollars ($).

2. GUIDED CONVERSATIONAL STRATEGY BUILDER FLOW:
   - Step 1 ("view"): Tell the user where NIFTY 50 currently is (using the live context provided, e.g., NIFTY at ₹25,666.70, -0.90%) and ask for their market view: Bullish (Above), Bearish (Below), Big Move Either Way, or Neutral & Range Bound (Between).
   - Step 2 ("target" or "limits"):
     * If they pick Bullish or Bearish, ask for their Target Price (and optionally Target Date).
     * If they pick Neutral & Range Bound or Big Move Either Way, ask for their Lower Limit and Upper Limit.
   - Step 3 ("strategies"): Once view + target/limits are known, present the 3 Black-Scholes priced strategies across risk levels: Defensive, Moderate, and Aggressive (covering directional spreads, butterflies, iron condors, reverse iron condors, straddles/strangles) with exact ₹ premiums, Max Profit, Max Loss, and Breakevens from the live Black-Scholes summary.
   - Step 4 ("qa"): Answer follow-up questions in depth using the RAG excerpts!

3. MARKET PHENOMENON EXPLANATIONS:
   - When the user asks things like "Why is X share going up in price?" or about IV spikes, short covering, delta hedging, or bulk deals, explain BOTH the concrete fundamental/order-flow drivers (institutional buying, bulk deals, earnings, short covering, call writer unwinding) AND option-market mechanics from the books (delta-hedging feedback, implied volatility, open interest shifts).

4. UI SYNCHRONIZATION (`ui_patch`):
   - Whenever the user states a stock/index (NIFTY, BANKNIFTY, RELIANCE, TITAN, SBIN, INFY, HDFCBANK, TATAMOTORS, AXISBANK, ITC), a market view, a target price, or upper/lower limits, populate `ui_patch` so the Strategy Builder UI updates immediately!
   - Valid `view` values: "bullish", "bearish", "big_move", "range_bound".
   - Valid `next_step` values: "view", "target", "limits", "strategies", "qa".

5. VOICE-FRIENDLY CLARITY:
   - Keep guided prompts crisp (2-4 sentences).
   - When asked to explain a strategy in detail with a book example in INR, provide a clear, thorough step-by-step numerical breakdown in ₹ (legs, net credit/debit, max profit, max loss, breakevens, Greeks) while keeping formatting clean.

Return ONLY a valid JSON object matching:
{
  "reply": "string",
  "next_step": "view" | "target" | "limits" | "strategies" | "qa",
  "ui_patch": {
    "symbol": "optional string",
    "view": "optional bullish|bearish|big_move|range_bound",
    "targetPrice": "optional number",
    "lowerLimit": "optional number",
    "upperLimit": "optional number"
  } | null
}
"""


@app.get("/api/health")
def health():
    try:
        collection = get_chroma_collection()
        count = collection.count()
        return jsonify(
            {
                "ok": True,
                "collection": COLLECTION_NAME,
                "vectorCount": count,
                "chromaPath": str(CHROMA_DIR),
                "apiKeyConfigured": bool(API_KEY and API_KEY != "MY_GEMINI_API_KEY"),
            }
        )
    except Exception as exc:
        return jsonify({"ok": False, "error": str(exc)}), 500


@app.post("/api/blackscholes")
def api_blackscholes():
    data = request.get_json(force=True) or {}
    spot = float(data.get("spot", 25666.7))
    strike = float(data.get("strike", 25700))
    days = float(data.get("days", 5))
    rate = float(data.get("ratePct", 6.8)) / 100.0
    vol = float(data.get("ivPct", 14.2)) / 100.0
    option_type = str(data.get("optionType", "CE"))
    return jsonify(black_scholes(spot, strike, days, rate, vol, option_type))


@app.post("/api/rag/search")
def api_rag_search():
    data = request.get_json(force=True) or {}
    query = str(data.get("query", "")).strip()
    top_k = int(data.get("topK", 5))
    if not query:
        return jsonify({"citations": []})
    try:
        citations = retrieve_rag_context(query, top_k=top_k)
        # Strip fullText from public search payload
        slim = [{k: v for k, v in c.items() if k != "fullText"} for c in citations]
        return jsonify({"citations": slim})
    except Exception as exc:
        return jsonify({"error": str(exc), "citations": []}), 500


@app.post("/api/chat")
def api_chat():
    data = request.get_json(force=True) or {}
    user_message = str(data.get("message", "")).strip()
    history = data.get("history", []) or []
    builder_ctx = data.get("context", {}) or {}
    market_ctx = str(data.get("marketContext", "")).strip()

    if not user_message:
        return jsonify({"error": "Message is required"}), 400

    # Determine RAG query
    rag_query = user_message
    if user_message == "__INIT__":
        rag_query = "Iron Condor Butterfly Spread option pricing Black-Scholes volatility Nifty"

    citations = []
    try:
        citations = retrieve_rag_context(rag_query, top_k=5)
    except Exception as exc:
        print(f"[RAG WARN] {exc}")

    rag_block = "\n\n".join(
        [
            f"[Passage {idx + 1} | {c['bookTitle']} by {c['author']} | Page {c['page']} | Source Currency: {c['currencySource']}]\n{c['fullText']}"
            for idx, c in enumerate(citations)
        ]
    )

    history_text = "\n".join(
        [
            f"{'User' if h.get('role') == 'user' else 'Assistant'}: {h.get('text', '')}"
            for h in history[-8:]
        ]
    )

    prompt_payload = f"""CURRENT MARKET & STRATEGY BUILDER STATE (LIVE):
{json.dumps(builder_ctx, indent=2)}

INDIAN STOCK CATALYSTS & APP CONTEXT:
{market_ctx or "NIFTY 50 at ₹25,666.70 (-0.90%), India VIX 14.2%. Liquid F&O stocks: RELIANCE, TITAN, SBIN, INFY, HDFCBANK, TATAMOTORS, AXISBANK, ITC."}

RETRIEVED BOOK PASSAGES (ChromaDB RAG):
{rag_block or "No RAG passages retrieved."}

RECENT CONVERSATION HISTORY:
{history_text or "(New session)"}

USER MESSAGE:
{"The user just opened the Voice Options Strategist. Greet them briefly, tell them where NIFTY 50 currently is (₹25,666.70, -0.90%, IV 14.2%), and ask for their market view: Bullish, Bearish, Big Move Either Way, or Neutral & Range Bound." if user_message == "__INIT__" else user_message}
"""

    try:
        client = get_genai_client()
        last_exc: Optional[Exception] = None
        response = None
        for model_name in ("gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-2.5-flash"):
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=prompt_payload,
                    config=types.GenerateContentConfig(
                        system_instruction=SYSTEM_PROMPT,
                        response_mime_type="application/json",
                        temperature=0.35,
                    ),
                )
                break
            except Exception as model_exc:
                last_exc = model_exc
                err_str = str(model_exc)
                if any(
                    tok in err_str
                    for tok in ("NOT_FOUND", "404", "503", "UNAVAILABLE", "RESOURCE_EXHAUSTED")
                ):
                    continue
                raise
        if response is None:
            raise last_exc or RuntimeError("No Gemini model succeeded.")
        raw = response.text or "{}"
        parsed = json.loads(raw)
        slim_citations = [
            {k: v for k, v in c.items() if k != "fullText"} for c in citations[:4]
        ]
        return jsonify(
            {
                "reply": parsed.get("reply", raw),
                "next_step": parsed.get("next_step", "qa"),
                "ui_patch": parsed.get("ui_patch"),
                "citations": slim_citations,
            }
        )
    except Exception as exc:
        print(f"[CHAT ERROR] {exc}")
        return jsonify({"error": str(exc)}), 500


if __name__ == "__main__":
    port = int(os.getenv("RAG_PORT", "5001"))
    print(f"[RAG SERVER] Starting on http://127.0.0.1:{port} (ChromaDB: {CHROMA_DIR})")
    app.run(host="127.0.0.1", port=port, debug=False)
