from app.scoring.vms import calculate_vms, classify_vms


def test_classify_vms_thresholds() -> None:
    assert classify_vms(95.0) == "Extraordinario"
    assert classify_vms(85.0) == "Excelente"
    assert classify_vms(75.0) == "Muy interesante"
    assert classify_vms(65.0) == "Interesante"
    assert classify_vms(45.0) == "Baja prioridad"


def test_calculate_vms_extraordinary_spike() -> None:
    breakdown = calculate_vms(
        peak_z_score=5.5,
        total_messages=120,
        unique_users=80,
        participation_ratio=0.85,
        laugh_count=90,
        hype_count=15,
        clip_requests=4,
        cheer_bits=500,
        duration_seconds=35,
    )

    assert breakdown.vms_score >= 85.0
    assert breakdown.classification in ("Excelente", "Extraordinario")
    assert breakdown.m_score >= 80.0
    assert breakdown.u_score >= 80.0
    assert breakdown.r_score >= 80.0
    assert breakdown.s_score >= 80.0


def test_calculate_vms_low_activity() -> None:
    breakdown = calculate_vms(
        peak_z_score=0.5,
        total_messages=3,
        unique_users=2,
        participation_ratio=0.6,
        laugh_count=0,
        hype_count=0,
        clip_requests=0,
        cheer_bits=0,
        duration_seconds=10,
    )

    assert breakdown.vms_score < 40.0
    assert breakdown.classification == "Baja prioridad"
