"use client";

import { useQuery } from "@tanstack/react-query";

import { getHealth } from "@/services/api";

export function useHealth() {
  return useQuery({
    queryKey: ["health"],
    queryFn: getHealth,
    refetchInterval: 5000,
    retry: false,
  });
}
