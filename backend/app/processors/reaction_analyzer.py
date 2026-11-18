"""Lexical / emote based emotion analysis for Twitch chat messages.

Detects four reaction families that typically precede a viral clip:

* laugh  -> momentos graciosos (jajaja, KEKW, LUL, 😂 ...)
* hype   -> momentos épicos   (POG, VAMOOOS, QUE JUGADA, 🔥 ...)
* shock  -> sorpresa / caos   (WTF, NO PUEDE SER, OMG, 😱 ...)
* clip   -> petición explícita de clip (!clip, clipeen, clip it ...)

Besides the boolean flags it computes an ``intensity`` value (0-1) based on
CAPS LOCK, repeated letters, exclamation marks and emote spam, and returns the
normalised keywords that triggered the match (used for moment labels).
"""

import re
from dataclasses import dataclass, field
from typing import Any

# --------------------------------------------------------------------------- #
# Lexicons
# --------------------------------------------------------------------------- #
LAUGH_REGEX = re.compile(
    r"(?i)"
    r"\b(?:j+[aeiou]+){2,}j*\b"  # jaja, jajajaja, jejeje, jijiji
    r"|\b(?:a?j[ajks]{3,})\b"  # jsjsjs, ajsjajs, jajsjs
    r"|\b(?:h+[ae]+){2,}h*\b"  # haha, hehe
    r"|\b(?:k{3,})\b"  # kkkkk
    r"|\b(?:x+d+|xdd+)\b"  # xD, XDDD
    r"|\b(?:lo+l|lmf?ao+|rofl|kekw|kekl|lulw?|omegalul|icant|pepelaugh|elegiggle"
    r"|me\s+muero|me\s+meo|me\s+parto|que\s+risa|lmaoo+|lul+)\b"
    r"|[😂🤣💀😹😆]"
)
HYPE_REGEX = re.compile(
    r"(?i)"
    r"\b(?:pog+(?:gers|champ|u|ers)?|pogu|komodohype|hypers|kreygasm|ezclap|letsgo+"
    r"|vamo{2,}s*|vamos{2,}|lets?\s*go+|clutch|insane|crack|bestia|goat|brutal|tremendo"
    r"|incre[ií]ble|monstruo|golazo+|go{2,}l+|w+\s*play|que\s+jugada|vaya\s+jugada"
    r"|que\s+locura|locura|epic[oa]?|top\s*1|god+)\b"
    r"|(?:^|\s)w+(?:\s|$)"  # W / WWWW standalone
    r"|[🔥🏆⚡💪🐐🙌🚀]"
)
SHOCK_REGEX = re.compile(
    r"(?i)"
    r"\b(?:wtf+|omg+|omfg|no{3,}|no\s+puede\s+ser|que\s+(?:paso|pas[oó]|acaba\s+de\s+pasar)"
    r"|hostia|ostia|madre\s+m[ií]a|dios+\s+m[ií]o|wha+t{2,}|whaa+t+|bruh+|monkas|monkaw"
    r"|dafuq|waytoodank|rip|nani|se\s+muri[oó])\b"
    r"|\bqu[eé]+\?{2,}"
    r"|(?:^|\s)f(?:\s|$)"  # press F
    r"|\bD:"
    r"|[😱😳🤯😮😨🫢😵]"
)
CLIP_REGEX = re.compile(
    r"(?i)!clip\b"
    r"|\b(?:clip+\s*(?:that|it|esto|eso)|clip+e(?:a|en|alo|enlo|ad)|clip+azo"
    r"|alguien\s+clip|momento\s+clip|clipeenlo+|clipeen|clipea|tiktok)\b"
    r"|[🎬📹🎥]"
)

LAUGH_EMOTES = {
    "kekw", "lul", "omegalul", "lulw", "lol", "elegiggle", "pepelaugh", "kekl",
    "icant", "4head", "jajaja",
}
HYPE_EMOTES = {
    "pog", "poggers", "pogchamp", "pogu", "komodohype", "kreygasm", "hypers",
    "ezclap", "catjam", "peepoclap", "gigachad", "letsgo",
}
SHOCK_EMOTES = {"monkas", "monkaw", "waytoodank", "d:", "pausechamp", "notlikethis", "biblethump"}

_REPEAT_RE = re.compile(r"(.)\1{3,}")
_COLLAPSE_RE = re.compile(r"(.)\1{2,}")
_EMOJI_RE = re.compile(r"[\U0001F300-\U0001FAFF\u2600-\u27BF]")


@dataclass
class ReactionAnalysis:
    has_laugh: bool
    has_hype: bool
    has_clip_request: bool
    emote_count: int
    laugh_weight: int
    hype_weight: int
    has_shock: bool = False
    shock_weight: int = 0
    intensity: float = 0.0
    keywords: list[str] = field(default_factory=list)

    @property
    def is_reaction(self) -> bool:
        return self.has_laugh or self.has_hype or self.has_shock or self.has_clip_request


def normalize_keyword(token: str) -> str:
    """Collapse repeated letters so 'JAJAJAJAJA'/'vamoooos' map to stable keys."""
    tok = token.strip().lower()
    tok = _COLLAPSE_RE.sub(r"\1\1", tok)
    if re.fullmatch(r"(?:j[aeiou]){2,}j?", tok):
        return "jaja"
    if re.fullmatch(r"(?:h[ae]){2,}h?", tok):
        return "haha"
    if re.fullmatch(r"x+d+", tok):
        return "xd"
    return tok[:16]


def _first_match(regex: re.Pattern[str], text: str) -> str | None:
    m = regex.search(text)
    if not m:
        return None
    return normalize_keyword(m.group(0))


def compute_intensity(text: str, emote_count: int) -> float:
    """0..1 score reflecting how 'loud' a message is."""
    letters = [c for c in text if c.isalpha()]
    caps_ratio = (sum(1 for c in letters if c.isupper()) / len(letters)) if len(letters) >= 4 else 0.0
    repeats = len(_REPEAT_RE.findall(text))
    exclaims = text.count("!") + text.count("?")
    emojis = len(_EMOJI_RE.findall(text))

    score = (
        0.40 * caps_ratio
        + 0.20 * min(repeats, 3) / 3
        + 0.15 * min(exclaims, 5) / 5
        + 0.25 * min(emojis + emote_count, 6) / 6
    )
    return round(min(score, 1.0), 3)


def analyze_message_reactions(
    text: str, emotes: list[dict[str, Any]] | None = None
) -> ReactionAnalysis:
    """Analyze a chat message for viral sentiment: laughter, hype, shock and clip requests."""
    emotes = emotes or []
    text = text or ""
    emote_count = len(emotes)
    keywords: list[str] = []

    laugh_kw = _first_match(LAUGH_REGEX, text)
    hype_kw = _first_match(HYPE_REGEX, text)
    shock_kw = _first_match(SHOCK_REGEX, text)
    clip_kw = _first_match(CLIP_REGEX, text)

    has_laugh_emote = has_hype_emote = has_shock_emote = False
    for e in emotes:
        name = str(e.get("text", "")).lower()
        if name in LAUGH_EMOTES:
            has_laugh_emote = True
            keywords.append(name)
        elif name in HYPE_EMOTES:
            has_hype_emote = True
            keywords.append(name)
        elif name in SHOCK_EMOTES:
            has_shock_emote = True
            keywords.append(name)

    # Emote names typed as plain text (very common with 7TV/BTTV emotes)
    lowered_tokens = {t.strip(".,!?:") for t in text.lower().split()}
    if not has_laugh_emote and lowered_tokens & LAUGH_EMOTES:
        has_laugh_emote = True
    if not has_hype_emote and lowered_tokens & HYPE_EMOTES:
        has_hype_emote = True
    if not has_shock_emote and lowered_tokens & SHOCK_EMOTES:
        has_shock_emote = True

    for kw in (laugh_kw, hype_kw, shock_kw, clip_kw):
        if kw and kw not in keywords:
            keywords.append(kw)

    has_laugh = bool(laugh_kw) or has_laugh_emote
    has_hype = bool(hype_kw) or has_hype_emote
    has_shock = bool(shock_kw) or has_shock_emote
    has_clip = bool(clip_kw)

    intensity = compute_intensity(text, emote_count)
    boost = 1 if intensity >= 0.5 else 0

    laugh_weight = ((2 if laugh_kw else 0) + (1 if has_laugh_emote else 0) + boost) if has_laugh else 0
    hype_weight = ((2 if hype_kw else 0) + (1 if has_hype_emote else 0) + boost) if has_hype else 0
    shock_weight = ((2 if shock_kw else 0) + (1 if has_shock_emote else 0) + boost) if has_shock else 0

    return ReactionAnalysis(
        has_laugh=has_laugh,
        has_hype=has_hype,
        has_clip_request=has_clip,
        emote_count=emote_count,
        laugh_weight=laugh_weight,
        hype_weight=hype_weight,
        has_shock=has_shock,
        shock_weight=shock_weight,
        intensity=intensity,
        keywords=keywords[:4],
    )
