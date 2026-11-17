from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession


async def test_dashboard_summary_and_settings(
    client: AsyncClient, test_db: AsyncSession
) -> None:
    # 1. Test summary endpoint when empty
    resp = await client.get("/api/v1/dashboard/summary")
    assert resp.status_code == 200
    data = resp.json()
    assert "connected_channels" in data
    assert "active_streams" in data
    assert "total_messages" in data
    assert "detected_moments" in data
    assert "generated_clips" in data
    assert "average_vms" in data
    assert "category_counts" in data

    # 2. Test get default settings
    resp_settings = await client.get("/api/v1/dashboard/settings")
    assert resp_settings.status_code == 200
    settings = resp_settings.json()
    assert settings["min_z_score"] == 2.5
    assert settings["default_clip_duration"] == 30
    assert settings["min_vms_score"] == 70.0
    assert settings["auto_generate_clips"] is True

    # 3. Test patch settings
    resp_patch = await client.patch(
        "/api/v1/dashboard/settings",
        json={"min_z_score": 3.0, "min_vms_score": 75.0, "default_clip_duration": 45},
    )
    assert resp_patch.status_code == 200
    updated = resp_patch.json()
    assert updated["min_z_score"] == 3.0
    assert updated["min_vms_score"] == 75.0
    assert updated["default_clip_duration"] == 45
    assert updated["auto_generate_clips"] is True

    # 4. Confirm persistence
    resp_check = await client.get("/api/v1/dashboard/settings")
    assert resp_check.status_code == 200
    assert resp_check.json()["min_z_score"] == 3.0
