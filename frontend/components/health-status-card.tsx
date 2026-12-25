"use client";

import { RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useHealth } from "@/hooks/use-health";
import { API_URL } from "@/services/api";
import type { DependencyStatus } from "@/types/health";

function StatusDot({ status }: { status: DependencyStatus | "unreachable" | "loading" }) {
  const isOk = status === "ok";
  const isLoading = status === "loading";
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <span
        className={`h-2 w-2 rounded-full ${
          isOk ? "bg-signal-ready" : isLoading ? "bg-signal-amber" : "bg-signal-live"
        }`}
      />
      <span className={isOk ? "text-foreground/90" : isLoading ? "text-[#f2c45a]" : "text-[#ff8589]"}>
        {isOk ? "Activo" : isLoading ? "Comprobando" : "Sin conexión"}
      </span>
    </span>
  );
}

export function HealthStatusCard() {
  const { data, isPending, isError, refetch, isFetching } = useHealth();

  const backend = isPending ? "loading" : isError ? "unreachable" : "ok";
  const db = data?.db ?? (isPending ? "loading" : "unreachable");
  const redis = data?.redis ?? (isPending ? "loading" : "unreachable");

  return (
    <Card className="w-full">
      <CardHeader className="border-b border-border pb-3">
        <CardTitle className="text-sm font-semibold">Estado del servicio</CardTitle>
        <CardDescription className="truncate font-mono text-[11px]">{API_URL}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2.5 pt-1 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">API (FastAPI)</span>
          <StatusDot status={backend} />
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Base de datos</span>
          <StatusDot status={db} />
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Cola (Redis)</span>
          <StatusDot status={redis} />
        </div>
        <Button
          variant="outline"
          size="sm"
          className="mt-1 h-7 text-xs"
          onClick={() => refetch()}
          disabled={isFetching}
        >
          <RefreshCw className={`h-3 w-3 ${isFetching ? "animate-spin" : ""}`} />
          {isFetching ? "Comprobando..." : "Comprobar estado"}
        </Button>
      </CardContent>
    </Card>
  );
}
