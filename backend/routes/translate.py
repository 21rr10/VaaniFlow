"""
Translation proxy using MyMemory API (free, no API key required for basic use).
Falls back gracefully if the external service is unavailable.
Provider abstraction allows swapping to Wispr Flow / Google Translate in future.

Supported languages: 22 Indian languages + English
"""

import os
import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional

router = APIRouter(prefix="/api/translate", tags=["translate"])

PROVIDER = os.getenv("TRANSLATION_PROVIDER", "mymemory")
WISPR_FLOW_API_KEY = os.getenv("WISPR_FLOW_API_KEY", "")
GOOGLE_TRANSLATE_KEY = os.getenv("GOOGLE_TRANSLATE_KEY", "")

MYMEMORY_URL = "https://api.mymemory.translated.net/get"

# BCP-47 language codes for 22 Indian languages
INDIAN_LANGUAGES = {
    "hi-IN": "Hindi",
    "bn-IN": "Bengali",
    "te-IN": "Telugu",
    "mr-IN": "Marathi",
    "ta-IN": "Tamil",
    "ur-IN": "Urdu",
    "gu-IN": "Gujarati",
    "kn-IN": "Kannada",
    "or-IN": "Odia",
    "ml-IN": "Malayalam",
    "pa-IN": "Punjabi",
    "as-IN": "Assamese",
    "mai-IN": "Maithili",
    "sa-IN": "Sanskrit",
    "sd-IN": "Sindhi",
    "kok-IN": "Konkani",
    "doi-IN": "Dogri",
    "ks-IN": "Kashmiri",
    "mni-IN": "Manipuri",
    "brx-IN": "Bodo",
    "sat-IN": "Santali",
    "ne-IN": "Nepali",
    "en-IN": "Indian English",
}


class TranslateRequest(BaseModel):
    text: str
    source_lang: str = "hi-IN"
    target_lang: str = "en-IN"


class TranslateResponse(BaseModel):
    original_text: str
    translated_text: str
    source_lang: str
    target_lang: str
    provider: str
    is_simulated: bool = False
    error: Optional[str] = None


@router.post("/", response_model=TranslateResponse)
async def translate(req: TranslateRequest):
    # If source is already English, skip translation
    if req.source_lang.startswith("en"):
        return TranslateResponse(
            original_text=req.text,
            translated_text=req.text,
            source_lang=req.source_lang,
            target_lang=req.target_lang,
            provider="passthrough",
        )

    # Future Wispr Flow hook
    if PROVIDER == "wispr_flow" and WISPR_FLOW_API_KEY:
        # Placeholder for Wispr Flow translation API
        # Replace with actual SDK call when available
        return TranslateResponse(
            original_text=req.text,
            translated_text=f"[Wispr Flow translation of: {req.text}]",
            source_lang=req.source_lang,
            target_lang=req.target_lang,
            provider="wispr_flow",
            is_simulated=True,
        )

    # MyMemory free translation (no key needed)
    src = req.source_lang.split("-")[0]
    tgt = req.target_lang.split("-")[0]
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                MYMEMORY_URL,
                params={"q": req.text, "langpair": f"{src}|{tgt}"},
            )
            resp.raise_for_status()
            data = resp.json()
            translated = data.get("responseData", {}).get("translatedText", "")
            if not translated or translated == req.text or "MYMEMORY WARNING" in translated.upper():
                raise ValueError("Empty or rate-limited translation")
            return TranslateResponse(
                original_text=req.text,
                translated_text=translated,
                source_lang=req.source_lang,
                target_lang=req.target_lang,
                provider="mymemory",
            )
    except Exception:
        pass

    # Fallback: Google Translate public endpoint (no key needed)
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                "https://translate.googleapis.com/translate_a/single",
                params={"client": "gtx", "sl": src, "tl": tgt, "dt": "t", "q": req.text},
            )
            resp.raise_for_status()
            data = resp.json()
            translated = "".join(part[0] for part in data[0] if part and part[0])
            if not translated:
                raise ValueError("Empty translation")
            return TranslateResponse(
                original_text=req.text,
                translated_text=translated,
                source_lang=req.source_lang,
                target_lang=req.target_lang,
                provider="google_gtx",
            )
    except Exception as e:
        return TranslateResponse(
            original_text=req.text,
            translated_text="[Translation unavailable]",
            source_lang=req.source_lang,
            target_lang=req.target_lang,
            provider="unavailable",
            error=str(e),
        )


@router.get("/languages")
def get_languages():
    """Return supported Indian language codes and names."""
    return {
        "languages": [
            {"code": code, "name": name}
            for code, name in INDIAN_LANGUAGES.items()
        ],
        "total": len(INDIAN_LANGUAGES),
    }
