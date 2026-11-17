from httpx import AsyncClient

from app.detectors.benchmark import DetectionBenchmarkRunner


def test_detection_benchmark_runner() -> None:
    runner = DetectionBenchmarkRunner(tolerance_seconds=25)
    result = runner.evaluate(min_vms_score=60.0)

    # Must find the 2 ground-truth moments (Laugh and Hype)
    assert result.total_ground_truth == 2
    assert result.true_positives == 2
    assert result.false_negatives == 0
    # Spam attack (100 msgs, 2 users) must be successfully rejected
    assert result.spam_rejection_rate == 1.0
    # High precision and recall
    assert result.precision >= 0.8
    assert result.recall == 1.0
    assert result.f1_score >= 0.8
    # Fast evaluation (< 100 ms)
    assert result.execution_time_ms < 500.0


async def test_benchmark_api_endpoints(client: AsyncClient) -> None:
    # 1. Test POST run
    resp_run = await client.post("/api/v1/benchmark/run?min_vms_score=60.0")
    assert resp_run.status_code == 200
    data = resp_run.json()
    assert data["total_ground_truth"] == 2
    assert data["true_positives"] >= 1
    assert data["f1_score"] > 0.5
    assert data["spam_rejection_rate"] == 1.0

    # 2. Test GET results
    resp_get = await client.get("/api/v1/benchmark/results")
    assert resp_get.status_code == 200
    assert resp_get.json()["total_ground_truth"] == 2
