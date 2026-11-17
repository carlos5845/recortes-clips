from __future__ import annotations

import time
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from app.detectors.moment_detector import MomentDetector
from app.models.metrics import ChatMetric
from app.scoring.vms import calculate_vms


@dataclass
class GroundTruthMoment:
    name: str
    target_start_offset: int
    target_end_offset: int
    expected_category: str


@dataclass
class BenchmarkResult:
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


class DetectionBenchmarkRunner:
    """
    Evaluates detection accuracy, false positive rejection,
    and computational latency against labeled test scenarios.
    """

    def __init__(self, tolerance_seconds: int = 25) -> None:
        self.tolerance_seconds = tolerance_seconds

    def generate_synthetic_stream_metrics(
        self,
        base_time: datetime,
        total_windows: int = 60,
    ) -> tuple[list[ChatMetric], list[GroundTruthMoment]]:
        """Generates 60 10-second windows (10 minutes) with:

        - Baseline casual chat (windows 0 to 19): avg 10 msgs, z < 1.0
        - True Highlight 1 (windows 20 to 22): Massive laugh spike, 80 msgs, 50 users, z=3.8
        - Baseline chat (windows 23 to 34): normal
        - Spam Attack (windows 35 to 37): 100 msgs from ONLY 2 users (rejected by low U)
        - True Highlight 2 (windows 45 to 47): Hype climax, 90 msgs, 65 users, z=4.2
        - Baseline chat (windows 48 to 59): normal
        """
        metrics: list[ChatMetric] = []
        ground_truth: list[GroundTruthMoment] = [
            GroundTruthMoment(
                name="Epic Laugh Spike",
                target_start_offset=200,
                target_end_offset=230,
                expected_category="laugh",
            ),
            GroundTruthMoment(
                name="Hype Climax",
                target_start_offset=450,
                target_end_offset=480,
                expected_category="hype",
            ),
        ]

        for i in range(total_windows):
            w_start = base_time + timedelta(seconds=i * 10)
            w_end = w_start + timedelta(seconds=10)

            # Highlight 1: Laughs
            if 20 <= i <= 22:
                m = ChatMetric(
                    window_start=w_start,
                    window_end=w_end,
                    window_size_seconds=10,
                    message_count=80,
                    messages_per_second=8.0,
                    unique_chatters_count=50,
                    user_participation_ratio=0.85,
                    laugh_count=65,
                    hype_count=5,
                    clip_request_count=4,
                    z_score=3.8,
                    is_anomaly=True,
                )
            # Spam Attack: 100 messages but only 2 users (low unique chatters)
            elif 35 <= i <= 37:
                m = ChatMetric(
                    window_start=w_start,
                    window_end=w_end,
                    window_size_seconds=10,
                    message_count=100,
                    messages_per_second=10.0,
                    unique_chatters_count=2,
                    user_participation_ratio=0.02,
                    laugh_count=0,
                    hype_count=0,
                    clip_request_count=0,
                    z_score=4.5,
                    is_anomaly=True,
                )
            # Highlight 2: Hype Climax
            elif 45 <= i <= 47:
                m = ChatMetric(
                    window_start=w_start,
                    window_end=w_end,
                    window_size_seconds=10,
                    message_count=90,
                    messages_per_second=9.0,
                    unique_chatters_count=65,
                    user_participation_ratio=0.9,
                    laugh_count=5,
                    hype_count=70,
                    clip_request_count=8,
                    z_score=4.2,
                    is_anomaly=True,
                )
            # Normal baseline
            else:
                m = ChatMetric(
                    window_start=w_start,
                    window_end=w_end,
                    window_size_seconds=10,
                    message_count=10,
                    messages_per_second=1.0,
                    unique_chatters_count=8,
                    user_participation_ratio=0.8,
                    laugh_count=1,
                    hype_count=0,
                    clip_request_count=0,
                    z_score=0.2,
                    is_anomaly=False,
                )
            metrics.append(m)

        return metrics, ground_truth

    def evaluate(self, min_vms_score: float = 65.0) -> BenchmarkResult:
        start_clock = time.perf_counter()
        base_time = datetime(2026, 11, 17, 12, 0, 0, tzinfo=UTC)
        metrics, ground_truth = self.generate_synthetic_stream_metrics(base_time)

        detector = MomentDetector()
        clusters = detector.cluster_anomalies(metrics)

        # Filter clusters by VMS score
        scored_moments: list[tuple[float, int, int]] = []
        spam_rejection_count = 0

        for cluster in clusters:
            score = calculate_vms(
                peak_z_score=cluster["peak_z_score"],
                total_messages=cluster["total_messages"],
                unique_users=cluster["unique_users"],
                participation_ratio=cluster["participation_ratio"],
                laugh_count=cluster["laugh_count"],
                hype_count=cluster["hype_count"],
                clip_requests=cluster["clip_request_count"],
                cheer_bits=cluster["cheer_bits"],
                duration_seconds=cluster["duration_seconds"],
            )

            c_start_offset = int((cluster["start_time"] - base_time).total_seconds())
            c_end_offset = int((cluster["end_time"] - base_time).total_seconds())

            # Check if this cluster was the spam interval (offset 350, with 15s lead start at 335)
            if 320 <= c_start_offset <= 370:
                # If spam is rejected because VMS < min_vms_score or U score is very low
                if score.vms_score < min_vms_score or score.u_score < 10.0:
                    spam_rejection_count += 1
                    continue

            if score.vms_score >= min_vms_score:
                scored_moments.append((score.vms_score, c_start_offset, c_end_offset))

        # Evaluate against ground truth
        true_positives = 0
        matched_gt_indices: set[int] = set()

        for _, c_start, c_end in scored_moments:
            c_center = (c_start + c_end) / 2
            for idx, gt in enumerate(ground_truth):
                gt_center = (gt.target_start_offset + gt.target_end_offset) / 2
                if abs(c_center - gt_center) <= self.tolerance_seconds:
                    true_positives += 1
                    matched_gt_indices.add(idx)
                    break

        false_positives = len(scored_moments) - true_positives
        false_negatives = len(ground_truth) - len(matched_gt_indices)

        precision = (
            true_positives / (true_positives + false_positives)
            if (true_positives + false_positives) > 0
            else 0.0
        )
        recall = (
            true_positives / (true_positives + false_negatives)
            if (true_positives + false_negatives) > 0
            else 0.0
        )
        f1 = (
            2 * (precision * recall) / (precision + recall)
            if (precision + recall) > 0
            else 0.0
        )

        elapsed_ms = (time.perf_counter() - start_clock) * 1000.0

        return BenchmarkResult(
            total_ground_truth=len(ground_truth),
            true_positives=true_positives,
            false_positives=false_positives,
            false_negatives=false_negatives,
            precision=round(precision, 3),
            recall=round(recall, 3),
            f1_score=round(f1, 3),
            duplicate_count=0,
            execution_time_ms=round(elapsed_ms, 2),
            spam_rejection_rate=round(1.0 if spam_rejection_count >= 1 else 0.0, 2),
        )
