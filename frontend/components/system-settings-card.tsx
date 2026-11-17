"use client";

import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useSystemSettings, useUpdateSystemSettings } from "@/hooks/use-dashboard";
import type { SystemSettings } from "@/types/dashboard";

function SettingsForm({ settings }: { settings: SystemSettings }) {
  const updateMutation = useUpdateSystemSettings();

  const [minZScore, setMinZScore] = useState<number>(settings.min_z_score);
  const [minVmsScore, setMinVmsScore] = useState<number>(settings.min_vms_score);
  const [clipDuration, setClipDuration] = useState<number>(settings.default_clip_duration);
  const [leadSeconds, setLeadSeconds] = useState<number>(settings.lead_seconds);
  const [tailSeconds, setTailSeconds] = useState<number>(settings.tail_seconds);
  const [autoGen, setAutoGen] = useState<boolean>(settings.auto_generate_clips);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);

  const handleSave = () => {
    updateMutation.mutate(
      {
        min_z_score: Number(minZScore),
        min_vms_score: Number(minVmsScore),
        default_clip_duration: Number(clipDuration),
        lead_seconds: Number(leadSeconds),
        tail_seconds: Number(tailSeconds),
        auto_generate_clips: Boolean(autoGen),
      },
      {
        onSuccess: () => {
          setSavedSuccess(true);
          setTimeout(() => setSavedSuccess(false), 3000);
        },
      }
    );
  };

  return (
    <div className="space-y-4">
      {savedSuccess && (
        <div className="flex justify-end">
          <Badge variant="outline" className="bg-green-500/10 text-green-700 border-green-500/30 text-xs">
            ✓ Guardado correctamente
          </Badge>
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
        {/* Z-Score */}
        <div className="flex flex-col gap-1.5 p-3 rounded-lg border bg-card/60">
          <label className="font-semibold text-foreground flex items-center justify-between">
            <span>Sensibilidad Anomalía (Z-Score)</span>
            <span className="font-mono text-purple-600 dark:text-purple-400 font-bold">
              +{minZScore}σ
            </span>
          </label>
          <input
            type="range"
            min="1.5"
            max="5.0"
            step="0.1"
            value={minZScore}
            onChange={(e) => setMinZScore(parseFloat(e.target.value))}
            className="w-full accent-purple-600"
          />
          <span className="text-[10px] text-muted-foreground">
            Umbral mínimo de desviación respecto a la media móvil del chat (default +2.5σ).
          </span>
        </div>

        {/* VMS Threshold */}
        <div className="flex flex-col gap-1.5 p-3 rounded-lg border bg-card/60">
          <label className="font-semibold text-foreground flex items-center justify-between">
            <span>Puntuación Mínima VMS</span>
            <span className="font-mono text-blue-600 dark:text-blue-400 font-bold">
              {minVmsScore} pts
            </span>
          </label>
          <input
            type="range"
            min="50"
            max="95"
            step="1"
            value={minVmsScore}
            onChange={(e) => setMinVmsScore(parseFloat(e.target.value))}
            className="w-full accent-blue-600"
          />
          <span className="text-[10px] text-muted-foreground">
            Score mínimo requerido para marcar un momento como clip candidato (default 70 pts).
          </span>
        </div>

        {/* Clip Duration */}
        <div className="flex flex-col gap-1.5 p-3 rounded-lg border bg-card/60">
          <label className="font-semibold text-foreground flex items-center justify-between">
            <span>Duración Nominal Clip</span>
            <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">
              {clipDuration}s
            </span>
          </label>
          <input
            type="range"
            min="15"
            max="60"
            step="5"
            value={clipDuration}
            onChange={(e) => setClipDuration(parseInt(e.target.value, 10))}
            className="w-full accent-emerald-600"
          />
          <span className="text-[10px] text-muted-foreground">
            Duración del fragmento de vídeo recortado (15s a 60s).
          </span>
        </div>

        {/* Lead Time */}
        <div className="flex flex-col gap-1.5 p-3 rounded-lg border bg-card/60">
          <label className="font-semibold text-foreground flex items-center justify-between">
            <span>Margen Previo (Lead Context)</span>
            <span className="font-mono text-foreground font-bold">{leadSeconds}s</span>
          </label>
          <input
            type="number"
            min="5"
            max="30"
            value={leadSeconds}
            onChange={(e) => setLeadSeconds(parseInt(e.target.value, 10) || 15)}
            className="border rounded px-2 py-1 bg-background text-xs"
          />
          <span className="text-[10px] text-muted-foreground">
            Segundos anteriores al clímax para captar la jugada/contexto completo.
          </span>
        </div>

        {/* Tail Time */}
        <div className="flex flex-col gap-1.5 p-3 rounded-lg border bg-card/60">
          <label className="font-semibold text-foreground flex items-center justify-between">
            <span>Margen Posterior (Tail Context)</span>
            <span className="font-mono text-foreground font-bold">{tailSeconds}s</span>
          </label>
          <input
            type="number"
            min="5"
            max="30"
            value={tailSeconds}
            onChange={(e) => setTailSeconds(parseInt(e.target.value, 10) || 20)}
            className="border rounded px-2 py-1 bg-background text-xs"
          />
          <span className="text-[10px] text-muted-foreground">
            Segundos posteriores para registrar la reacción del streamer.
          </span>
        </div>

        {/* Auto-generate switch */}
        <div className="flex flex-col justify-between p-3 rounded-lg border bg-card/60">
          <label className="font-semibold text-foreground flex items-center justify-between cursor-pointer">
            <span>Auto-generar Clips</span>
            <input
              type="checkbox"
              checked={autoGen}
              onChange={(e) => setAutoGen(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-purple-600 focus:ring-purple-500 accent-purple-600"
            />
          </label>
          <span className="text-[10px] text-muted-foreground mt-2">
            Generar clips automáticamente en segundo plano cuando un momento supere el VMS configurado.
          </span>
          <div className="mt-3 flex justify-end">
            <Button
              size="sm"
              onClick={handleSave}
              disabled={updateMutation.isPending}
              className="text-xs h-7 px-3"
            >
              {updateMutation.isPending ? "Guardando..." : "💾 Guardar Cambios"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SystemSettingsCard() {
  const { data: settings, isPending } = useSystemSettings();

  return (
    <Card className="w-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-xl flex items-center gap-2">
          <span>⚙️ Configuración del Motor y Detección</span>
        </CardTitle>
        <CardDescription>
          Ajuste fino de la sensibilidad estadística Z-Score, umbrales VMS y reglas de sincronización (Fase 7.5)
        </CardDescription>
      </CardHeader>

      <CardContent>
        {isPending || !settings ? (
          <div className="text-sm text-muted-foreground py-4 text-center">Cargando configuración...</div>
        ) : (
          <SettingsForm key={JSON.stringify(settings)} settings={settings} />
        )}
      </CardContent>
    </Card>
  );
}
