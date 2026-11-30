from sqlmodel import SQLModel, Field, Relationship
from typing import Optional, List
from datetime import datetime, timezone
import json


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


# ─── Meetings ────────────────────────────────────────────────────────────────

class Meeting(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    title: str
    started_at: datetime = Field(default_factory=_utc_now)
    ended_at: Optional[datetime] = None
    status: str = "completed"          # live | demo | processing | completed
    language_hint: str = "hi-IN"       # primary language code
    segments: List["TranscriptSegment"] = Relationship(back_populates="meeting")


class MeetingCreate(SQLModel):
    title: str
    language_hint: str = "hi-IN"
    status: str = "completed"


class MeetingUpdate(SQLModel):
    title: Optional[str] = None
    status: Optional[str] = None
    ended_at: Optional[datetime] = None


class MeetingRead(SQLModel):
    id: int
    title: str
    started_at: datetime
    ended_at: Optional[datetime]
    status: str
    language_hint: str


# ─── Transcript Segments ──────────────────────────────────────────────────────

class TranscriptSegment(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    meeting_id: int = Field(foreign_key="meeting.id")
    speaker_label: str = "Speaker 1"
    timestamp_ms: int = 0              # ms from meeting start
    original_text: str
    detected_language: str = "hi-IN"  # BCP-47 language tag
    is_uncertain: bool = False         # marks low-confidence segments
    is_demo: bool = False              # true if scripted/simulated
    translation_en: Optional[str] = None
    meeting: Optional[Meeting] = Relationship(back_populates="segments")


class SegmentCreate(SQLModel):
    meeting_id: int
    speaker_label: str = "Speaker 1"
    timestamp_ms: int = 0
    original_text: str
    detected_language: str = "hi-IN"
    is_uncertain: bool = False
    is_demo: bool = False
    translation_en: Optional[str] = None


class SegmentRead(SQLModel):
    id: int
    meeting_id: int
    speaker_label: str
    timestamp_ms: int
    original_text: str
    detected_language: str
    is_uncertain: bool
    is_demo: bool
    translation_en: Optional[str]


# ─── Slack Demo Messages ──────────────────────────────────────────────────────

class SlackMessage(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    workspace: str = "Demo Workspace"
    channel: str                       # e.g. #general, Group: Q4 Planning
    channel_type: str = "channel"     # channel | group  — never "dm"
    sender: str
    sent_at: datetime = Field(default_factory=_utc_now)
    original_text: str
    detected_language: str = "hi-IN"
    translation_en: Optional[str] = None
    is_demo: bool = True


class SlackMessageRead(SQLModel):
    id: int
    workspace: str
    channel: str
    channel_type: str
    sender: str
    sent_at: datetime
    original_text: str
    detected_language: str
    translation_en: Optional[str]
    is_demo: bool
