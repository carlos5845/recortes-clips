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
) -> VMSBreakdown:
    """Calculate the Viral Moment Score (0-100) using the formula defined in plan_maestro.md.

    VMS = 0.30*M + 0.20*U + 0.20*R + 0.20*S + 0.10*P
    """
    # 1. M: Message Intensity (30%)
    z_component = clamp(peak_z_score * 20.0, 0.0, 70.0)
    vol_component = clamp(total_messages * 2.0, 0.0, 30.0)
    m_score = round(clamp(z_component + vol_component), 1)

    # 2. U: User Participation (20%)
    # Rewards broad audience participation over isolated spamming
    u_score = round(clamp(unique_users * 4.0 * max(participation_ratio, 0.2)), 1)

    # 3. R: Reaction Intensity (20%)
    # Ratio of laughing and hype reactions relative to total messages
    reaction_msgs = laugh_count + hype_count
    reaction_ratio = reaction_msgs / max(total_messages, 1)
    r_score = round(clamp(reaction_ratio * 100.0 + min(reaction_msgs * 2.0, 30.0)), 1)

    # 4. S: Semantic Relevance & Clips (20%)
    # Explicit viewer demand for clips and financial cheers
    s_score = round(
        clamp(clip_requests * 25.0 + (25.0 if cheer_bits > 0 else 0.0)),
        1,
    )

    # 5. P: Persistence (10%)
    # Sustained reaction over time (target ~30-40 seconds for an optimal clip)
    p_score = round(clamp((duration_seconds / 35.0) * 100.0), 1)

    # Composite Viral Moment Score (VMS)
    vms_score = round(
        0.30 * m_score + 0.20 * u_score + 0.20 * r_score + 0.20 * s_score + 0.10 * p_score,
        1,
    )
    vms_score = clamp(vms_score, 0.0, 100.0)
    classification = classify_vms(vms_score)

    return VMSBreakdown(
        vms_score=vms_score,
        classification=classification,
        m_score=m_score,
        u_score=u_score,
        r_score=r_score,
        s_score=s_score,
        p_score=p_score,
    )
