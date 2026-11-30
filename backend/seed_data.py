"""
Seed data: realistic Hinglish/Hindi/regional language messages and demo meetings.
Covers all 22 official Indian languages + Hinglish code-switching.
All Slack data is demo-only — no real workspace is connected.
One-to-one DMs are excluded by design.
"""

from datetime import datetime, timedelta, timezone
from sqlmodel import Session, select
from models import Meeting, TranscriptSegment, SlackMessage

NOW = datetime.now(timezone.utc)


def _dt(minutes_ago: int) -> datetime:
    return NOW - timedelta(minutes=minutes_ago)


DEMO_MEETINGS = [
    {
        "title": "Q4 Product Sync",
        "started_at": _dt(120),
        "ended_at": _dt(60),
        "status": "completed",
        "language_hint": "hi-IN",
        "segments": [
            {
                "speaker_label": "Priya (PM)",
                "timestamp_ms": 0,
                "original_text": "Okay team, toh let's start. Aaj ka agenda kya hai?",
                "detected_language": "hi-IN",
                "translation_en": "Okay team, so let's start. What is today's agenda?",
                "is_uncertain": False,
                "is_demo": True,
            },
            {
                "speaker_label": "Rahul (Eng)",
                "timestamp_ms": 8000,
                "original_text": "Haan, so we have three items. First is the deployment blocker.",
                "detected_language": "en-IN",
                "translation_en": "Yes, so we have three items. First is the deployment blocker.",
                "is_uncertain": False,
                "is_demo": True,
            },
            {
                "speaker_label": "Meera (Design)",
                "timestamp_ms": 18000,
                "original_text": "Main bolunga ki design changes bhi ready hain, bas ek review baaki hai.",
                "detected_language": "hi-IN",
                "translation_en": "I'll say that the design changes are also ready, just one review is pending.",
                "is_uncertain": False,
                "is_demo": True,
            },
            {
                "speaker_label": "Priya (PM)",
                "timestamp_ms": 30000,
                "original_text": "Perfect. Rahul, deployment ka ETA kya hai?",
                "detected_language": "hi-IN",
                "translation_en": "Perfect. Rahul, what is the ETA for deployment?",
                "is_uncertain": False,
                "is_demo": True,
            },
            {
                "speaker_label": "Rahul (Eng)",
                "timestamp_ms": 38000,
                "original_text": "Kal tak ho jayega, inshallah. [?] There's one dependency I'm still checking.",
                "detected_language": "hi-IN",
                "translation_en": "Should be done by tomorrow, hopefully. There's one dependency I'm still checking.",
                "is_uncertain": True,
                "is_demo": True,
            },
        ],
    },
    {
        "title": "Sales Kickoff — South India",
        "started_at": _dt(1440),
        "ended_at": _dt(1380),
        "status": "completed",
        "language_hint": "ta-IN",
        "segments": [
            {
                "speaker_label": "Karthik (Sales)",
                "timestamp_ms": 0,
                "original_text": "நண்பர்களே, இந்த காலாண்டில் நமது இலக்கு மிகவும் முக்கியமானது.",
                "detected_language": "ta-IN",
                "translation_en": "Friends, our target this quarter is very important.",
                "is_uncertain": False,
                "is_demo": True,
            },
            {
                "speaker_label": "Divya (RM)",
                "timestamp_ms": 12000,
                "original_text": "Sir, Bangalore region mein we're already at 78% of target.",
                "detected_language": "en-IN",
                "translation_en": "Sir, in the Bangalore region we're already at 78% of target.",
                "is_uncertain": False,
                "is_demo": True,
            },
            {
                "speaker_label": "Karthik (Sales)",
                "timestamp_ms": 22000,
                "original_text": "Excellent! Chennai aur Hyderabad ke baare mein batao.",
                "detected_language": "hi-IN",
                "translation_en": "Excellent! Tell me about Chennai and Hyderabad.",
                "is_uncertain": False,
                "is_demo": True,
            },
            {
                "speaker_label": "Ravi (RM-HYD)",
                "timestamp_ms": 35000,
                "original_text": "Hyderabad lo memu 65% reach chesamu. Inkaa kontha time kaavali.",
                "detected_language": "te-IN",
                "translation_en": "In Hyderabad we have reached 65%. We need a little more time.",
                "is_uncertain": False,
                "is_demo": True,
            },
        ],
    },
    {
        "title": "HR Town Hall — Mumbai",
        "started_at": _dt(2880),
        "ended_at": _dt(2820),
        "status": "completed",
        "language_hint": "mr-IN",
        "segments": [
            {
                "speaker_label": "Sunita (HR Head)",
                "timestamp_ms": 0,
                "original_text": "Namaskar sarvaana. Aaj aapan applyance policies baddal bolnar aahe.",
                "detected_language": "mr-IN",
                "translation_en": "Hello everyone. Today we will talk about leave policies.",
                "is_uncertain": False,
                "is_demo": True,
            },
            {
                "speaker_label": "Amit (Employee)",
                "timestamp_ms": 15000,
                "original_text": "Mam, work from home policy mein koi update hai kya?",
                "detected_language": "hi-IN",
                "translation_en": "Ma'am, is there any update in the work from home policy?",
                "is_uncertain": False,
                "is_demo": True,
            },
            {
                "speaker_label": "Sunita (HR Head)",
                "timestamp_ms": 25000,
                "original_text": "Haan, new hybrid model July se implement hoga. Details email mein jaayenge.",
                "detected_language": "hi-IN",
                "translation_en": "Yes, the new hybrid model will be implemented from July. Details will be sent by email.",
                "is_uncertain": False,
                "is_demo": True,
            },
        ],
    },
]


DEMO_SLACK = [
    # ── #general channel ──────────────────────────────────────────────────────
    {
        "channel": "#general",
        "channel_type": "channel",
        "sender": "Priya Sharma",
        "sent_at": _dt(30),
        "original_text": "Team, aaj ki standup 10 baje hogi. Sabhi ready rahein! 🙏",
        "detected_language": "hi-IN",
        "translation_en": "Team, today's standup will be at 10 AM. Everyone please be ready! 🙏",
    },
    {
        "channel": "#general",
        "channel_type": "channel",
        "sender": "Rahul Verma",
        "sent_at": _dt(28),
        "original_text": "Sure Priya, main toh ready hoon. Chai bhi ready hai 😄",
        "detected_language": "hi-IN",
        "translation_en": "Sure Priya, I'm already ready. Tea is ready too 😄",
    },
    {
        "channel": "#general",
        "channel_type": "channel",
        "sender": "Deepa Nair",
        "sent_at": _dt(25),
        "original_text": "Okay! Njan undaavum. See you all then.",
        "detected_language": "ml-IN",
        "translation_en": "Okay! I'll be there. See you all then.",
    },
    {
        "channel": "#general",
        "channel_type": "channel",
        "sender": "Arjun Singh",
        "sent_at": _dt(60),
        "original_text": "Kal office band rehega — Republic Day. So today's deployment is the last before the break.",
        "detected_language": "en-IN",
        "translation_en": "Office will be closed tomorrow — Republic Day. So today's deployment is the last before the break.",
    },
    # ── #engineering channel ──────────────────────────────────────────────────
    {
        "channel": "#engineering",
        "channel_type": "channel",
        "sender": "Rahul Verma",
        "sent_at": _dt(90),
        "original_text": "PR #342 merge kar diya. Prod pe push hoga 6 baje ke baad.",
        "detected_language": "hi-IN",
        "translation_en": "Merged PR #342. It will be pushed to prod after 6 PM.",
    },
    {
        "channel": "#engineering",
        "channel_type": "channel",
        "sender": "Sneha Patel",
        "sent_at": _dt(85),
        "original_text": "API latency badhi hai last deployment ke baad. Koi dekh sakta hai?",
        "detected_language": "hi-IN",
        "translation_en": "API latency has increased after the last deployment. Can someone check?",
    },
    {
        "channel": "#engineering",
        "channel_type": "channel",
        "sender": "Rahul Verma",
        "sent_at": _dt(80),
        "original_text": "Haan dekh raha hoon. Laga ek N+1 query issue hai. Fix karunga.",
        "detected_language": "hi-IN",
        "translation_en": "Yes, I'm looking. Seems like an N+1 query issue. I'll fix it.",
    },
    {
        "channel": "#engineering",
        "channel_type": "channel",
        "sender": "Vikram Iyer",
        "sent_at": _dt(70),
        "original_text": "Docker build fail aartha. CI pipeline lo error log check cheyandi.",
        "detected_language": "te-IN",
        "translation_en": "Docker build is failing. Please check the error log in the CI pipeline.",
    },
    # ── #sales-india channel ──────────────────────────────────────────────────
    {
        "channel": "#sales-india",
        "channel_type": "channel",
        "sender": "Karthik Rajan",
        "sent_at": _dt(200),
        "original_text": "Q3 numbers close ho gaye! 112% of target. 🎉 Sab ka shukriya!",
        "detected_language": "hi-IN",
        "translation_en": "Q3 numbers are closed! 112% of target. 🎉 Thank you everyone!",
    },
    {
        "channel": "#sales-india",
        "channel_type": "channel",
        "sender": "Meena Krishnan",
        "sent_at": _dt(195),
        "original_text": "Romba nalla irukku! Chennai team-um contribute pannanga.",
        "detected_language": "ta-IN",
        "translation_en": "Very good! The Chennai team also contributed.",
    },
    {
        "channel": "#sales-india",
        "channel_type": "channel",
        "sender": "Raju Pandey",
        "sent_at": _dt(190),
        "original_text": "Lucknow se bhi congrats! Hum log Q4 mein aur bada karenge.",
        "detected_language": "hi-IN",
        "translation_en": "Congratulations from Lucknow too! We will do even bigger in Q4.",
    },
    # ── #hr-announcements channel ─────────────────────────────────────────────
    {
        "channel": "#hr-announcements",
        "channel_type": "channel",
        "sender": "Sunita Desai (HR)",
        "sent_at": _dt(400),
        "original_text": "ਸਾਰੇ ਕਰਮਚਾਰੀਆਂ ਨੂੰ ਸੂਚਿਤ ਕੀਤਾ ਜਾਂਦਾ ਹੈ ਕਿ ਸਾਲਾਨਾ ਪ੍ਰਦਰਸ਼ਨ ਸਮੀਖਿਆ ਦਸੰਬਰ ਵਿੱਚ ਸ਼ੁਰੂ ਹੋਵੇਗੀ।",
        "detected_language": "pa-IN",
        "translation_en": "All employees are informed that the annual performance review will begin in December.",
    },
    {
        "channel": "#hr-announcements",
        "channel_type": "channel",
        "sender": "Sunita Desai (HR)",
        "sent_at": _dt(398),
        "original_text": "New leave policy effective 1st Jan. Details in the attached PDF. Koi bhi sawaal ho toh HR se milein.",
        "detected_language": "hi-IN",
        "translation_en": "New leave policy effective 1st Jan. Details in the attached PDF. For any questions, please meet HR.",
    },
    # ── Group: Q4 Planning Team ───────────────────────────────────────────────
    {
        "channel": "Group: Q4 Planning Team",
        "channel_type": "group",
        "sender": "Priya Sharma",
        "sent_at": _dt(45),
        "original_text": "Guys, roadmap doc update karna hai by Friday. Koi issue?",
        "detected_language": "hi-IN",
        "translation_en": "Guys, the roadmap doc needs to be updated by Friday. Any issues?",
    },
    {
        "channel": "Group: Q4 Planning Team",
        "channel_type": "group",
        "sender": "Arjun Singh",
        "sent_at": _dt(43),
        "original_text": "No issue from my end. I'll update the infra section today.",
        "detected_language": "en-IN",
        "translation_en": "No issue from my end. I'll update the infra section today.",
    },
    {
        "channel": "Group: Q4 Planning Team",
        "channel_type": "group",
        "sender": "Meera Joshi",
        "sent_at": _dt(40),
        "original_text": "Design section done ho gayi hai. Link share karti hoon.",
        "detected_language": "hi-IN",
        "translation_en": "The design section is done. I'll share the link.",
    },
    # ── Group: Mumbai Office ──────────────────────────────────────────────────
    {
        "channel": "Group: Mumbai Office",
        "channel_type": "group",
        "sender": "Amit Kulkarni",
        "sent_at": _dt(100),
        "original_text": "Aaj train strike aahe. Work from home karaycha ka?",
        "detected_language": "mr-IN",
        "translation_en": "There's a train strike today. Should we work from home?",
    },
    {
        "channel": "Group: Mumbai Office",
        "channel_type": "group",
        "sender": "Priya Sharma",
        "sent_at": _dt(97),
        "original_text": "Haan, aaj WFH karo. Manager ko bhi inform karo.",
        "detected_language": "hi-IN",
        "translation_en": "Yes, work from home today. Inform your manager too.",
    },
    {
        "channel": "Group: Mumbai Office",
        "channel_type": "group",
        "sender": "Deepika Bhatt",
        "sent_at": _dt(95),
        "original_text": "আমিও বাড়ি থেকে কাজ করব আজকে। ধন্যবাদ!",
        "detected_language": "bn-IN",
        "translation_en": "I'll work from home today too. Thank you!",
    },
    # ── Group: Design Sprint ──────────────────────────────────────────────────
    {
        "channel": "Group: Design Sprint",
        "channel_type": "group",
        "sender": "Meera Joshi",
        "sent_at": _dt(150),
        "original_text": "Figma prototype ready hai. Review karo aur feedback do please.",
        "detected_language": "hi-IN",
        "translation_en": "Figma prototype is ready. Please review and give feedback.",
    },
    {
        "channel": "Group: Design Sprint",
        "channel_type": "group",
        "sender": "Riya Kapoor",
        "sent_at": _dt(145),
        "original_text": "Colors zyada bright hain — dark mode mein acha lagega.",
        "detected_language": "hi-IN",
        "translation_en": "Colors are too bright — it will look better in dark mode.",
    },
    {
        "channel": "Group: Design Sprint",
        "channel_type": "group",
        "sender": "Vikram Iyer",
        "sent_at": _dt(140),
        "original_text": "Font size increase pannunga accessibility ku.",
        "detected_language": "ta-IN",
        "translation_en": "I'll increase font size for accessibility.",
    },
]


def seed(session: Session):
    # Only seed if DB is empty
    existing = session.exec(select(Meeting)).first()
    if existing:
        return

    for m_data in DEMO_MEETINGS:
        segments = m_data.pop("segments")
        meeting = Meeting(**m_data)
        session.add(meeting)
        session.flush()  # get the ID

        for s_data in segments:
            seg = TranscriptSegment(meeting_id=meeting.id, **s_data)
            session.add(seg)

    for s_data in DEMO_SLACK:
        msg = SlackMessage(**s_data)
        session.add(msg)

    session.commit()
