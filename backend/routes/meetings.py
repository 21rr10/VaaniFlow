import asyncio
import io
import os
import wave
import numpy as np
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlmodel import Session, select
from typing import Dict, List
from datetime import datetime

from database import get_session
from models import (
    Meeting, MeetingCreate, MeetingUpdate, MeetingRead,
    TranscriptSegment, SegmentCreate, SegmentRead,
)

router = APIRouter(prefix="/api/meetings", tags=["meetings"])


@router.get("/", response_model=List[MeetingRead])
def list_meetings(session: Session = Depends(get_session)):
    meetings = session.exec(select(Meeting).order_by(Meeting.started_at.desc())).all()
    return meetings


@router.post("/", response_model=MeetingRead)
def create_meeting(data: MeetingCreate, session: Session = Depends(get_session)):
    meeting = Meeting(**data.dict())
    session.add(meeting)
    session.commit()
    session.refresh(meeting)
    return meeting


@router.get("/{meeting_id}", response_model=MeetingRead)
def get_meeting(meeting_id: int, session: Session = Depends(get_session)):
    meeting = session.get(Meeting, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    return meeting


@router.patch("/{meeting_id}", response_model=MeetingRead)
def update_meeting(meeting_id: int, data: MeetingUpdate, session: Session = Depends(get_session)):
    meeting = session.get(Meeting, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    for field, value in data.dict(exclude_unset=True).items():
        setattr(meeting, field, value)
    session.add(meeting)
    session.commit()
    session.refresh(meeting)
    return meeting


@router.delete("/{meeting_id}")
def delete_meeting(meeting_id: int, session: Session = Depends(get_session)):
    meeting = session.get(Meeting, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    # delete segments first
    segs = session.exec(select(TranscriptSegment).where(TranscriptSegment.meeting_id == meeting_id)).all()
    for seg in segs:
        session.delete(seg)
    session.delete(meeting)
    session.commit()
    return {"ok": True}


# ── Segments ──────────────────────────────────────────────────────────────────

@router.get("/{meeting_id}/segments", response_model=List[SegmentRead])
def list_segments(meeting_id: int, session: Session = Depends(get_session)):
    segs = session.exec(
        select(TranscriptSegment)
        .where(TranscriptSegment.meeting_id == meeting_id)
        .order_by(TranscriptSegment.timestamp_ms)
    ).all()
    return segs


@router.post("/{meeting_id}/segments", response_model=SegmentRead)
def add_segment(meeting_id: int, data: SegmentCreate, session: Session = Depends(get_session)):
    meeting = session.get(Meeting, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    seg = TranscriptSegment(**data.dict())
    seg.meeting_id = meeting_id
    session.add(seg)
    session.commit()
    session.refresh(seg)
    return seg


@router.patch("/{meeting_id}/segments/{seg_id}", response_model=SegmentRead)
def edit_segment(
    meeting_id: int,
    seg_id: int,
    body: dict,
    session: Session = Depends(get_session),
):
    seg = session.get(TranscriptSegment, seg_id)
    if not seg or seg.meeting_id != meeting_id:
        raise HTTPException(status_code=404, detail="Segment not found")
    # Only allow editing original_text and translation_en
    allowed = {"original_text", "translation_en", "speaker_label"}
    for key, val in body.items():
        if key in allowed:
            setattr(seg, key, val)
    session.add(seg)
    session.commit()
    session.refresh(seg)
    return seg


# ── Acoustic Speaker Differentiation (per-meeting lightweight clustering) ─────

_SPEAKER_PROFILES: Dict[int, List[dict]] = {}
_MAX_SPEAKERS = 6
_SPEAKER_DIST_THRESHOLD = 0.28


def _extract_voice_features(wav_bytes: bytes) -> np.ndarray | None:
    """Extract normalized [pitch_f0, spectral_centroid, zcr] from voiced frames."""
    try:
        with wave.open(io.BytesIO(wav_bytes), "rb") as wf:
            sr = wf.getframerate()
            n_frames = wf.getnframes()
            raw = wf.readframes(n_frames)
            if wf.getsampwidth() != 2 or n_frames < sr * 0.25:
                return None
            samples = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
            if wf.getnchannels() > 1:
                samples = samples.reshape(-1, wf.getnchannels()).mean(axis=1)
    except Exception:
        return None

    frame_len = int(sr * 0.04)  # 40ms frames
    hop = int(sr * 0.02)
    if len(samples) < frame_len:
        return None

    pitches: List[float] = []
    centroids: List[float] = []
    zcrs: List[float] = []

    min_lag = max(1, int(sr / 350))  # 350 Hz max
    max_lag = min(frame_len - 1, int(sr / 75))  # 75 Hz min
    freqs = np.fft.rfftfreq(frame_len, d=1.0 / sr)

    for start in range(0, len(samples) - frame_len, hop):
        frame = samples[start : start + frame_len]
        rms = float(np.sqrt(np.mean(frame * frame)))
        if rms < 0.01:
            continue

        # Zero-crossing rate
        zcr = float(np.mean(np.abs(np.diff(np.signbit(frame)))))
        zcrs.append(zcr)

        # Spectral centroid
        mag = np.abs(np.fft.rfft(frame * np.hanning(frame_len)))
        mag_sum = float(np.sum(mag))
        if mag_sum > 1e-6:
            centroids.append(float(np.sum(freqs * mag) / mag_sum))

        # Autocorrelation pitch estimate
        ac = np.correlate(frame, frame, mode="full")[frame_len - 1 :]
        if ac[0] > 1e-6 and max_lag > min_lag:
            ac_norm = ac / ac[0]
            seg = ac_norm[min_lag:max_lag]
            peak_idx = int(np.argmax(seg))
            if seg[peak_idx] > 0.3:
                pitches.append(sr / (min_lag + peak_idx))

    if not centroids:
        return None

    pitch_hz = float(np.median(pitches)) if pitches else 160.0
    centroid_hz = float(np.median(centroids))
    zcr_val = float(np.median(zcrs))

    # Normalize into roughly [0, 1] scale
    return np.array([
        (pitch_hz - 75.0) / 275.0,
        min(centroid_hz, 4000.0) / 4000.0,
        min(zcr_val, 0.35) / 0.35,
    ], dtype=np.float32)


def _identify_speaker(meeting_id: int, wav_bytes: bytes) -> str:
    feat = _extract_voice_features(wav_bytes)
    if feat is None:
        return "Speaker 1"

    profiles = _SPEAKER_PROFILES.setdefault(meeting_id, [])
    if not profiles:
        profiles.append({"label": "Speaker 1", "centroid": feat, "count": 1})
        return "Speaker 1"

    dists = [float(np.linalg.norm(feat - p["centroid"])) for p in profiles]
    best_idx = int(np.argmin(dists))
    if dists[best_idx] <= _SPEAKER_DIST_THRESHOLD or len(profiles) >= _MAX_SPEAKERS:
        p = profiles[best_idx]
        p["centroid"] = 0.7 * p["centroid"] + 0.3 * feat
        p["count"] += 1
        return p["label"]

    label = f"Speaker {len(profiles) + 1}"
    profiles.append({"label": label, "centroid": feat, "count": 1})
    return label


# ── Server-side Audio Chunk Transcription (fallback when browser STT fails) ───

def _transcribe_wav_sync(wav_bytes: bytes, language: str, meeting_id: int) -> dict:
    speaker_label = _identify_speaker(meeting_id, wav_bytes)
    openai_key = os.getenv("OPENAI_API_KEY", "").strip()
    if openai_key:
        from openai import OpenAI
        client = OpenAI(api_key=openai_key)
        buf = io.BytesIO(wav_bytes)
        buf.name = "chunk.wav"
        res = client.audio.transcriptions.create(
            model="whisper-1",
            file=buf,
            language=language.split("-")[0],
        )
        return {
            "text": (res.text or "").strip(),
            "language": language,
            "speaker_label": speaker_label,
            "provider": "openai_whisper",
        }

    import speech_recognition as sr
    recognizer = sr.Recognizer()
    with sr.AudioFile(io.BytesIO(wav_bytes)) as source:
        audio = recognizer.record(source)
    try:
        text = recognizer.recognize_google(audio, language=language)
        return {
            "text": text.strip(),
            "language": language,
            "speaker_label": speaker_label,
            "provider": "google_web_speech",
        }
    except sr.UnknownValueError:
        return {"text": "", "language": language, "speaker_label": speaker_label, "provider": "google_web_speech"}
    except sr.RequestError as e:
        return {"text": "", "language": language, "speaker_label": speaker_label, "provider": "unavailable", "error": str(e)}


@router.post("/transcribe")
async def transcribe_audio_chunk(
    file: UploadFile = File(...),
    language: str = Form("hi-IN"),
    meeting_id: int = Form(0),
):
    """Transcribe a 16kHz mono PCM WAV chunk from the microphone and estimate speaker."""
    wav_bytes = await file.read()
    if len(wav_bytes) < 1024:
        return {"text": "", "language": language, "speaker_label": "Speaker 1", "provider": "skipped"}
    return await asyncio.to_thread(_transcribe_wav_sync, wav_bytes, language, meeting_id)
