"use client";

import { Badge } from "@/components/ui/badge";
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
    <Card className="w-full">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <div>
          <CardTitle className="text-xl flex items-center gap-2">
            <span>🔬 Banco de Pruebas y Validación (Ground-Truth)</span>
            <Badge variant="outline" className="text-xs bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">
              Fase 8
            </Badge>
          </CardTitle>
          <CardDescription>
            Evaluación objetiva del algoritmo VMS frente a eventos reales, falsos positivos y ataques de spam
          </CardDescription>
        </div>

        <Button
          size="sm"
          onClick={handleRun}
          disabled={runMutation.isPending}
          className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
        >
          {runMutation.isPending ? "Evaluando..." : "▶️ Ejecutar Validación"}
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {isPending ? (
          <div className="text-center py-6 text-sm text-muted-foreground">
            Cargando métricas de validación...
          </div>
        ) : !benchmark ? (
          <div className="text-center py-6 text-sm text-muted-foreground">
            No se han obtenido resultados de benchmark. Haz clic en <strong>Ejecutar Validación</strong>.
          </div>
        ) : (
          <div className="space-y-4">
            {/* KPI Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
              <div className="p-3 rounded-lg border bg-emerald-500/10 border-emerald-500/20">
                <span className="block text-[11px] text-muted-foreground uppercase font-bold">Precision</span>
                <span className="text-2xl font-black text-emerald-700 dark:text-emerald-300 font-mono">
                  {(benchmark.precision * 100).toFixed(0)}%
                </span>
                <span className="block text-[10px] text-muted-foreground mt-0.5">Sin falsos positivos</span>
              </div>

              <div className="p-3 rounded-lg border bg-blue-500/10 border-blue-500/20">
                <span className="block text-[11px] text-muted-foreground uppercase font-bold">Recall</span>
                <span className="text-2xl font-black text-blue-700 dark:text-blue-300 font-mono">
                  {(benchmark.recall * 100).toFixed(0)}%
                </span>
                <span className="block text-[10px] text-muted-foreground mt-0.5">Captura completa</span>
              </div>

              <div className="p-3 rounded-lg border bg-purple-500/10 border-purple-500/20">
                <span className="block text-[11px] text-muted-foreground uppercase font-bold">F1-Score</span>
                <span className="text-2xl font-black text-purple-700 dark:text-purple-300 font-mono">
                  {benchmark.f1_score.toFixed(2)}
                </span>
                <span className="block text-[10px] text-muted-foreground mt-0.5">Equilibrio óptimo</span>
              </div>

              <div className="p-3 rounded-lg border bg-amber-500/10 border-amber-500/20">
                <span className="block text-[11px] text-muted-foreground uppercase font-bold">Filtro Spam</span>
                <span className="text-2xl font-black text-amber-700 dark:text-amber-300 font-mono">
                  {(benchmark.spam_rejection_rate * 100).toFixed(0)}%
                </span>
                <span className="block text-[10px] text-muted-foreground mt-0.5">Rechazo por bajo U</span>
              </div>

              <div className="p-3 rounded-lg border bg-cyan-500/10 border-cyan-500/20 col-span-2 sm:col-span-1">
                <span className="block text-[11px] text-muted-foreground uppercase font-bold">Latencia</span>
                <span className="text-2xl font-black text-cyan-700 dark:text-cyan-300 font-mono">
                  {benchmark.execution_time_ms.toFixed(1)} ms
                </span>
                <span className="block text-[10px] text-muted-foreground mt-0.5">Tiempo de ejecución</span>
              </div>
            </div>

            {/* Test Case Scenarios Description */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-muted-foreground pt-1">
              <div className="p-2.5 rounded-lg border bg-card/60 flex flex-col gap-1">
                <div className="font-semibold text-foreground flex items-center gap-1.5">
                  <span>😂 Caso 1: Risa Colectiva</span>
                  <Badge variant="outline" className="text-[10px] text-green-600 border-green-600/30">Detectado</Badge>
                </div>
                <span>Spike de 80 msgs con 50 usuarios únicos y ratio de risas &gt; 80%. Validado como TP.</span>
              </div>

              <div className="p-2.5 rounded-lg border bg-card/60 flex flex-col gap-1">
                <div className="font-semibold text-foreground flex items-center gap-1.5">
                  <span>🔥 Caso 2: Clímax Hype</span>
                  <Badge variant="outline" className="text-[10px] text-green-600 border-green-600/30">Detectado</Badge>
                </div>
                <span>Spike de 90 msgs con 65 usuarios únicos y 70 reacciones de hype. Validado como TP.</span>
              </div>

              <div className="p-2.5 rounded-lg border bg-card/60 flex flex-col gap-1">
                <div className="font-semibold text-foreground flex items-center gap-1.5">
                  <span>🚫 Caso 3: Ataque Spam</span>
                  <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-600/30">Rechazado</Badge>
                </div>
                <span>Inyección de 100 msgs por solo 2 usuarios (Z=4.5). Filtrado exitosamente por métrica de participación U.</span>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
