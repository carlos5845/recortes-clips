"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useHealth } from "@/hooks/use-health";
import { API_URL } from "@/services/api";
import type { DependencyStatus } from "@/types/health";

function StatusBadge({ status }: { status: DependencyStatus | "unreachable" | "loading" }) {
  const variant = status === "ok" ? "default" : status === "loading" ? "secondary" : "destructive";
  return <Badge variant={variant}>{status}</Badge>;
}

export function HealthStatusCard() {
  const { data, isPending, isError, refetch, isFetching } = useHealth();

  const backend = isPending ? "loading" : isError ? "unreachable" : "ok";
  const db = data?.db ?? (isPending ? "loading" : "unreachable");
  const redis = data?.redis ?? (isPending ? "loading" : "unreachable");

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Estado del sistema</CardTitle>
        <CardDescription>
          Backend en <code>{API_URL}</code>
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span>Backend (FastAPI)</span>
          <StatusBadge status={backend} />
        </div>
        <div className="flex items-center justify-between">
          <span>Base de datos (PostgreSQL)</span>
          <StatusBadge status={db} />
        </div>
        <div className="flex items-center justify-between">
          <span>Cola (Redis)</span>
          <StatusBadge status={redis} />
        </div>
        <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
          {isFetching ? "Comprobando..." : "Comprobar de nuevo"}
        </Button>
      </CardContent>
    </Card>
  );
}
