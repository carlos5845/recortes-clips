from pydantic import BaseModel


class BenchmarkRunResponse(BaseModel):
    total_ground_truth: int
    true_positives: int
    false_positives: int
    false_negatives: int
    precision: float
    recall: float
    f1_score: float
    duplicate_count: int
    execution_time_ms: float
    spam_rejection_rate: float
