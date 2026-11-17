import re
from dataclasses import dataclass
from typing import Any

LAUGH_REGEX = re.compile(
    r"(?i)\b(ja|je|ji|ha|he){2,}\b|\b(kekw|lul|lmao|lmfao|rofl|xd+|omegalul|lulw)\b|[😂🤣💀]"
)
HYPE_REGEX = re.compile(
    r"(?i)\b(pog|poggers|pogchamp|komodohype|vamos+|lets?\s*go+|clutch|insane|vaya\s*jugada|omg|wtf+|w\s*play)\b|[🔥😱🏆⚡]"
)
CLIP_REGEX = re.compile(
    r"(?i)!clip\b|\b(clip\s*that|clip\s*it|clipea|clipealo|clipeenlo|clipeen|alguien\s*clip)\b|[🎬📹]"
)

LAUGH_EMOTES = {"kekw", "lul", "omegalul", "lulw", "lol", "elegiggle", "pepelaugh"}
HYPE_EMOTES = {"pog", "poggers", "pogchamp", "komodohype", "kreygasm", "hypers", "monkas"}


@dataclass
class ReactionAnalysis:
    has_laugh: bool
    has_hype: bool
    has_clip_request: bool
    emote_count: int
    laugh_weight: int
    hype_weight: int


def analyze_message_reactions(
    text: str, emotes: list[dict[str, Any]] | None = None
) -> ReactionAnalysis:
    """Analyze a chat message for viral sentiment: laughter, hype, and clip requests."""
    emotes = emotes or []
    emote_count = len(emotes)

    has_laugh_text = bool(LAUGH_REGEX.search(text))
    has_hype_text = bool(HYPE_REGEX.search(text))
    has_clip = bool(CLIP_REGEX.search(text))

    # Check emotes
    has_laugh_emote = False
    has_hype_emote = False

    for e in emotes:
        name = str(e.get("text", "")).lower()
        if name in LAUGH_EMOTES:
            has_laugh_emote = True
        if name in HYPE_EMOTES:
            has_hype_emote = True

    has_laugh = has_laugh_text or has_laugh_emote
    has_hype = has_hype_text or has_hype_emote

    laugh_weight = (2 if has_laugh_text else 0) + (1 if has_laugh_emote else 0)
    hype_weight = (2 if has_hype_text else 0) + (1 if has_hype_emote else 0)

    return ReactionAnalysis(
        has_laugh=has_laugh,
        has_hype=has_hype,
        has_clip_request=has_clip,
        emote_count=emote_count,
        laugh_weight=laugh_weight,
        hype_weight=hype_weight,
    )
