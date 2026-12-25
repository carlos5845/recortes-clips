"use client";

import { Play } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useBenchmarkResults, useRunBenchmark } from "@/hooks/use-benchmark";

export function BenchmarkEvaluationCard() {
  const { data: benchmark, isPending } = useBenchmarkResults();
  const runMutation = useRunBenchmark();

  const handleRun = () => {
    runMutation.mutate(60.0);
  };

  return (
    <Card className="w-full rounded-2xl border-dusty-grape-100 bg-white">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-dusty-grape-100 pb-4">
        <div className="space-y-1">
          <CardTitle className="text-base font-semibold text-prussian-blue-950">
            Pruebas del detector
          </CardTitle>
          <CardDescription className="text-xs text-dusty-grape-600">
            Evalúa la precisión frente a momentos reales de risas, hype y ataques de spam.
          </CardDescription>
        </div>

        <Button
          size="sm"
          onClick={handleRun}
          disabled={runMutation.isPending}
          className="h-9 rounded-xl bg-prussian-blue-900 px-3.5 text-xs font-medium text-white hover:bg-prussian-blue-800 shrink-0"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          {runMutation.isPending ? "Evaluando..." : "Ejecutar validación"}
        </Button>
      </CardHeader>

      <CardContent className="space-y-4 pt-2">
        {isPending ? (
          <div className="py-8 text-center text-sm text-dusty-grape-500">
            Cargando resultados...
          </div>
        ) : !benchmark ? (
          <div className="py-8 text-center text-sm text-dusty-grape-500">
            Pulsa <strong className="text-prussian-blue-950">Ejecutar validación</strong> para medir la precisión actual.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="rounded-xl bg-pearl-aqua-50 p-3.5">
                <span className="block text-[11px] text-pearl-aqua-700">Precisión</span>
                <span className="mt-1 block font-mono text-xl font-bold text-prussian-blue-950 tabular-nums">
                  {(benchmark.precision * 100).toFixed(0)}%
                </span>
                <span className="block text-[11px] text-dusty-grape-500">sin falsos positivos</span>
              </div>
              <div className="rounded-xl bg-prussian-blue-50 p-3.5">
                <span className="block text-[11px] text-prussian-blue-700">Cobertura</span>
                <span className="mt-1 block font-mono text-xl font-bold text-prussian-blue-950 tabular-nums">
                  {(benchmark.recall * 100).toFixed(0)}%
                </span>
                <span className="block text-[11px] text-dusty-grape-500">momentos hallados</span>
              </div>
              <div className="rounded-xl bg-dusty-grape-50 p-3.5">
                <span className="block text-[11px] text-dusty-grape-700">Puntaje F1</span>
                <span className="mt-1 block font-mono text-xl font-bold text-prussian-blue-950 tabular-nums">
                  {benchmark.f1_score.toFixed(2)}
                </span>
                <span className="block text-[11px] text-dusty-grape-500">equilibrio general</span>
              </div>
              <div className="rounded-xl bg-thistle-50 p-3.5">
                <span className="block text-[11px] text-thistle-700">Filtro spam</span>
                <span className="mt-1 block font-mono text-xl font-bold text-prussian-blue-950 tabular-nums">
                  {(benchmark.spam_rejection_rate * 100).toFixed(0)}%
                </span>
                <span className="block text-[11px] text-dusty-grape-500">rechazado</span>
              </div>
              <div className="rounded-xl bg-azure-mist-50 p-3.5 col-span-2 sm:col-span-1">
                <span className="block text-[11px] text-azure-mist-800">Latencia</span>
                <span className="mt-1 block font-mono text-xl font-bold text-prussian-blue-950 tabular-nums">
                  {benchmark.execution_time_ms.toFixed(1)} ms
                </span>
                <span className="block text-[11px] text-dusty-grape-500">por corrida</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-xs">
              <div className="rounded-xl border border-dusty-grape-100 bg-dusty-grape-50/40 p-3.5 space-y-1">
                <div className="flex items-center justify-between font-semibold text-prussian-blue-950">
                  <span>Risa colectiva</span>
                  <span className="text-[11px] text-pearl-aqua-700">Detectado</span>
                </div>
                <p className="text-dusty-grape-600">
                  80 mensajes de 50 usuarios con más del 80% de risas.
                </p>
              </div>
              <div className="rounded-xl border border-dusty-grape-100 bg-dusty-grape-50/40 p-3.5 space-y-1">
                <div className="flex items-center justify-between font-semibold text-prussian-blue-950">
                  <span>Pico de hype</span>
                  <span className="text-[11px] text-pearl-aqua-700">Detectado</span>
                </div>
                <p className="text-dusty-grape-600">
                  90 mensajes de 65 usuarios con 70 reacciones de emoción.
                </p>
              </div>
              <div className="rounded-xl border border-dusty-grape-100 bg-dusty-grape-50/40 p-3.5 space-y-1">
                <div className="flex items-center justify-between font-semibold text-prussian-blue-950">
                  <span>Ataque de spam</span>
                  <span className="text-[11px] text-thistle-700">Rechazado</span>
                </div>
                <p className="text-dusty-grape-600">
                  100 mensajes enviados por solo 2 cuentas. Descartado por baja participación.
                </p>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
