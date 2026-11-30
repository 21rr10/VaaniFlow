"""
Slack Demo Route — serves pre-seeded multilingual Slack-style messages.
NOTE: This is a clearly labeled Demo Workspace.
      No real Slack connection exists. No messages are sent or modified.
      One-to-one DMs are excluded from all queries by design.
"""

from fastapi import APIRouter, Depends, Query
from sqlmodel import Session, select
from typing import List, Optional

from database import get_session
from models import SlackMessage, SlackMessageRead

router = APIRouter(prefix="/api/slack", tags=["slack"])

# DM channel_type is excluded at query level — never returned
_EXCLUDED_TYPES = {"dm"}


@router.get("/messages", response_model=List[SlackMessageRead])
def list_messages(
    channel: Optional[str] = Query(None, description="Filter by channel name"),
    channel_type: Optional[str] = Query(None, description="channel | group"),
    limit: int = Query(50, le=200),
    session: Session = Depends(get_session),
):
    stmt = (
        select(SlackMessage)
        .where(SlackMessage.channel_type.not_in(_EXCLUDED_TYPES))
        .order_by(SlackMessage.sent_at.desc())
    )
    if channel:
        stmt = stmt.where(SlackMessage.channel == channel)
    if channel_type:
        stmt = stmt.where(SlackMessage.channel_type == channel_type)
    stmt = stmt.limit(limit)
    return session.exec(stmt).all()


@router.get("/channels")
def list_channels(session: Session = Depends(get_session)):
    """Return distinct channels excluding DMs."""
    msgs = session.exec(
        select(SlackMessage)
        .where(SlackMessage.channel_type.not_in(_EXCLUDED_TYPES))
    ).all()
    seen = {}
    for m in msgs:
        key = m.channel
        if key not in seen:
            seen[key] = {
                "channel": m.channel,
                "channel_type": m.channel_type,
                "workspace": m.workspace,
            }
    return list(seen.values())


@router.get("/status")
def slack_status():
    """
    Returns the integration status.
    Real Slack OAuth is NOT configured in this prototype.
    """
    return {
        "connected": False,
        "workspace": "Demo Workspace",
        "note": (
            "Demo mode — not connected to real Slack. "
            "Wispr Flow / Slack OAuth integration hook is available. "
            "Set SLACK_BOT_TOKEN and WISPR_FLOW_API_KEY in .env to enable real mode."
        ),
        "features": {
            "real_slack": False,
            "wispr_flow_hook": True,
            "dm_exclusion": True,
            "languages_supported": 22,
        },
    }
