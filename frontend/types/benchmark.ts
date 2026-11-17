export interface BenchmarkResult {
  total_ground_truth: number;
  true_positives: number;
  false_positives: number;
  false_negatives: number;
  precision: number;
  recall: number;
  f1_score: number;
  duplicate_count: number;
  execution_time_ms: number;
  spam_rejection_rate: number;
}
