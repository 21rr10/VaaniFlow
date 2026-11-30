"""
Unified search across meeting transcripts and Slack demo messages.
Excludes one-to-one DMs by design.
Returns source-annotated results with original text and translation.
"""

from fastapi import APIRouter, Depends, Query
from sqlmodel import Session, select
from typing import List, Optional
from pydantic import BaseModel
from datetime import datetime

from database import get_session
from models import TranscriptSegment, SlackMessage, Meeting

router = APIRouter(prefix="/api/search", tags=["search"])

_EXCLUDED_CHANNEL_TYPES = {"dm"}


class SearchResult(BaseModel):
    source_type: str          # "meeting" | "slack"
    source_id: int
    source_title: str         # meeting title or channel name
    date: datetime
    detected_language: str
    original_text: str
    translation_en: Optional[str]
    speaker_or_sender: str
    is_demo: bool


@router.get("/", response_model=List[SearchResult])
def search(
    q: str = Query(..., min_length=1, description="Search query"),
    session: Session = Depends(get_session),
):
    q_lower = q.lower()
    results: List[SearchResult] = []

    # ── Search meeting transcript segments ────────────────────────────────────
    segments = session.exec(select(TranscriptSegment)).all()
    for seg in segments:
        haystack = (seg.original_text or "").lower() + " " + (seg.translation_en or "").lower()
        if q_lower in haystack:
            meeting = session.get(Meeting, seg.meeting_id)
            if meeting:
                results.append(
                    SearchResult(
                        source_type="meeting",
                        source_id=meeting.id,
                        source_title=meeting.title,
                        date=meeting.started_at,
                        detected_language=seg.detected_language,
                        original_text=seg.original_text,
                        translation_en=seg.translation_en,
                        speaker_or_sender=seg.speaker_label,
                        is_demo=seg.is_demo,
                    )
                )

    # ── Search Slack demo messages (exclude DMs) ───────────────────────────────
    slack_msgs = session.exec(
        select(SlackMessage).where(
            SlackMessage.channel_type.not_in(_EXCLUDED_CHANNEL_TYPES)
        )
    ).all()
    for msg in slack_msgs:
        haystack = (msg.original_text or "").lower() + " " + (msg.translation_en or "").lower()
        if q_lower in haystack:
            results.append(
                SearchResult(
                    source_type="slack",
                    source_id=msg.id,
                    source_title=msg.channel,
                    date=msg.sent_at,
                    detected_language=msg.detected_language,
                    original_text=msg.original_text,
                    translation_en=msg.translation_en,
                    speaker_or_sender=msg.sender,
                    is_demo=msg.is_demo,
                )
            )

    # Sort by date descending
    results.sort(key=lambda r: r.date, reverse=True)
    return results[:100]


@router.get("/stats")
def search_stats(session: Session = Depends(get_session)):
    """Overview stats for the dashboard."""
    meetings = session.exec(select(Meeting)).all()
    segments = session.exec(select(TranscriptSegment)).all()
    slack_msgs = session.exec(
        select(SlackMessage).where(
            SlackMessage.channel_type.not_in(_EXCLUDED_CHANNEL_TYPES)
        )
    ).all()

    lang_counts: dict = {}
    for seg in segments:
        lang_counts[seg.detected_language] = lang_counts.get(seg.detected_language, 0) + 1
    for msg in slack_msgs:
        lang_counts[msg.detected_language] = lang_counts.get(msg.detected_language, 0) + 1

    return {
        "total_meetings": len(meetings),
        "total_segments": len(segments),
        "total_slack_messages": len(slack_msgs),
        "language_distribution": lang_counts,
    }
