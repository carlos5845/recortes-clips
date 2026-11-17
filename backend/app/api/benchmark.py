from __future__ import annotations

from fastapi import APIRouter

from app.detectors.benchmark import DetectionBenchmarkRunner
from app.schemas.benchmark import BenchmarkRunResponse

router = APIRouter(prefix="/api/v1/benchmark", tags=["benchmark"])

# Cache latest benchmark result in memory
_latest_result: BenchmarkRunResponse | None = None


@router.post("/run", response_model=BenchmarkRunResponse)
async def run_benchmark(min_vms_score: float = 65.0) -> BenchmarkRunResponse:
    """Execute the detection validation benchmark against labeled ground-truth datasets."""
    global _latest_result
    runner = DetectionBenchmarkRunner()
    result = runner.evaluate(min_vms_score=min_vms_score)
    res = BenchmarkRunResponse(
        total_ground_truth=result.total_ground_truth,
        true_positives=result.true_positives,
        false_positives=result.false_positives,
        false_negatives=result.false_negatives,
        precision=result.precision,
        recall=result.recall,
        f1_score=result.f1_score,
        duplicate_count=result.duplicate_count,
        execution_time_ms=result.execution_time_ms,
        spam_rejection_rate=result.spam_rejection_rate,
    )
    _latest_result = res
    return res


@router.get("/results", response_model=BenchmarkRunResponse)
async def get_latest_benchmark_results() -> BenchmarkRunResponse:
    """Retrieve the most recent benchmark evaluation metrics."""
    global _latest_result
    if _latest_result is None:
        runner = DetectionBenchmarkRunner()
        res = runner.evaluate()
        _latest_result = BenchmarkRunResponse(
            total_ground_truth=res.total_ground_truth,
            true_positives=res.true_positives,
            false_positives=res.false_positives,
            false_negatives=res.false_negatives,
            precision=res.precision,
            recall=res.recall,
            f1_score=res.f1_score,
            duplicate_count=res.duplicate_count,
            execution_time_ms=res.execution_time_ms,
            spam_rejection_rate=res.spam_rejection_rate,
        )
    return _latest_result
