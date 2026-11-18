import math
from dataclasses import dataclass


def clamp(val: float, min_val: float = 0.0, max_val: float = 100.0) -> float:
    return max(min_val, min(val, max_val))


@dataclass
class VMSBreakdown:
    vms_score: float
    classification: str
    m_score: float
    u_score: float
    r_score: float
    s_score: float
    p_score: float


def classify_vms(score: float) -> str:
    """Classify VMS score into human-readable priority tier."""
    if score >= 90.0:
        return "Extraordinario"
    if score >= 80.0:
        return "Excelente"
    if score >= 70.0:
        return "Muy interesante"
    if score >= 60.0:
        return "Interesante"
    return "Baja prioridad"


def calculate_vms(
    peak_z_score: float,
    total_messages: int,
    unique_users: int,
    participation_ratio: float,
    laugh_count: int,
    hype_count: int,
    clip_requests: int,
    cheer_bits: int,
    duration_seconds: int,
    shock_count: int = 0,
    baseline_mean: float | None = None,
    window_count: int = 1,
    avg_intensity: float = 0.0,
    anomalous_windows: int | None = None,
) -> VMSBreakdown:
    """Viral Moment Score (0-100).

    VMS = 0.30*M + 0.20*U + 0.20*R + 0.20*S + 0.10*P

    * M (Mensajes): Z-score of the peak + volume lift over the channel baseline.
      Uses log scaling so it is comparable between small and huge channels.
    * U (Usuarios): breadth of participation (unique chatters, anti-spam ratio).
    * R (Reacciones): share of messages that are laughs / hype / shock + intensity.
    * S (Semántica): explicit clip demand (count and ratio) and cheers.
    * P (Persistencia): how many consecutive anomalous windows the reaction lasts.
    """
    total_messages = max(total_messages, 0)

    # 1. M: Message intensity (30%)
    z_component = clamp(peak_z_score * 15.0, 0.0, 70.0)
    if baseline_mean and baseline_mean > 0:
        expected = baseline_mean * max(window_count, 1)
        lift = total_messages / max(expected, 1.0)
        vol_component = clamp(math.log2(max(lift, 1.0)) * 10.0, 0.0, 30.0)
    else:
        vol_component = clamp(math.log10(total_messages + 1) * 15.0, 0.0, 30.0)
    m_score = round(clamp(z_component + vol_component), 1)

    # 2. U: User participation (20%)
    breadth = math.log10(max(unique_users, 0) + 1) * 50.0
    anti_spam = 0.5 + 0.5 * clamp(participation_ratio, 0.0, 1.0)
    u_score = round(clamp(breadth * anti_spam), 1)

    # 3. R: Reaction intensity (20%)
    reactions = laugh_count + hype_count + shock_count
    reaction_ratio = min(reactions / max(total_messages, 1), 1.0)
    r_score = round(
        clamp(
            reaction_ratio * 80.0
            + clamp(avg_intensity, 0.0, 1.0) * 15.0
            + min(math.log10(reactions + 1) * 10.0, 15.0)
        ),
        1,
    )

    # 4. S: Semantic relevance & clip demand (20%)
    clip_ratio = clip_requests / max(total_messages, 1)
    bits_component = (15.0 + min(cheer_bits / 50.0, 15.0)) if cheer_bits > 0 else 0.0
    s_score = round(clamp(min(clip_requests * 15.0, 60.0) + clip_ratio * 200.0 + bits_component), 1)

    # 5. P: Persistence (10%)
    if anomalous_windows is not None:
        p_score = round(clamp(anomalous_windows / 4.0 * 100.0), 1)
    else:
        p_score = round(clamp((duration_seconds / 35.0) * 100.0), 1)

    vms_score = round(
        0.30 * m_score + 0.20 * u_score + 0.20 * r_score + 0.20 * s_score + 0.10 * p_score,
        1,
    )
    vms_score = clamp(vms_score, 0.0, 100.0)

    return VMSBreakdown(
        vms_score=vms_score,
        classification=classify_vms(vms_score),
        m_score=m_score,
        u_score=u_score,
        r_score=r_score,
        s_score=s_score,
        p_score=p_score,
    )
