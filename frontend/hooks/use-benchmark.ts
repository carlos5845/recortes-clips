"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getBenchmarkResults, runBenchmark } from "@/services/api";

export function useBenchmarkResults() {
  return useQuery({
    queryKey: ["benchmark-results"],
    queryFn: getBenchmarkResults,
  });
}

export function useRunBenchmark() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (minVmsScore?: number) => runBenchmark(minVmsScore),
    onSuccess: (data) => {
      queryClient.setQueryData(["benchmark-results"], data);
    },
  });
}
