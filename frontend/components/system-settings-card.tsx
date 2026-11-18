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
  const [cooldown, setCooldown] = useState<number>(settings.cooldown_seconds ?? 30);
  const [minChatters, setMinChatters] = useState<number>(settings.min_unique_chatters ?? 3);
  const [minMsgs, setMinMsgs] = useState<number>(settings.min_messages_per_window ?? 5);
  const [emotionBurstRatio, setEmotionBurstRatio] = useState<number>(
    Math.round((settings.emotion_burst_ratio ?? 0.45) * 100)
  );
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
        cooldown_seconds: Number(cooldown),
        min_unique_chatters: Number(minChatters),
        min_messages_per_window: Number(minMsgs),
        emotion_burst_ratio: Number(emotionBurstRatio) / 100.0,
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
    <div className="space-y-5 text-left">
      {savedSuccess && (
        <div className="flex justify-end">
          <Badge variant="outline" className="bg-green-500/10 text-green-700 dark:text-green-300 border-green-500/30 text-xs">
            ✓ Configuración del motor actualizada correctamente
          </Badge>
        </div>
      )}

      {/* Section 1: Statistical Sensitivity */}
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2.5">
          1. Sensibilidad y Detección de Anomalías
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
          {/* Z-Score */}
          <div className="flex flex-col gap-1.5 p-3 rounded-lg border bg-card/60">
            <label className="font-semibold text-foreground flex items-center justify-between">
              <span>Umbral Z-Score (+σ)</span>
              <span className="font-mono text-purple-600 dark:text-purple-400 font-bold">
                +{minZScore.toFixed(1)}σ
              </span>
            </label>
            <input
              type="range"
              min="1.2"
              max="4.5"
              step="0.1"
              value={minZScore}
              onChange={(e) => setMinZScore(parseFloat(e.target.value))}
              className="w-full accent-purple-600 cursor-pointer"
            />
            <span className="text-[10px] text-muted-foreground">
              Desviación estadística sobre la media móvil robusta (MAD). Valores bajos (+1.8σ) detectan más momentos; altos (+3.0σ) solo picos extremos.
            </span>
          </div>

          {/* Min Messages Per Window */}
          <div className="flex flex-col gap-1.5 p-3 rounded-lg border bg-card/60">
            <label className="font-semibold text-foreground flex items-center justify-between">
              <span>Mensajes Mínimos (Ventana 10s)</span>
              <span className="font-mono text-purple-600 dark:text-purple-400 font-bold">
                {minMsgs} msgs
              </span>
            </label>
            <input
              type="range"
              min="2"
              max="20"
              step="1"
              value={minMsgs}
              onChange={(e) => setMinMsgs(parseInt(e.target.value, 10))}
              className="w-full accent-purple-600 cursor-pointer"
            />
            <span className="text-[10px] text-muted-foreground">
              Filtro de ruido: descarta ventanas con actividad insignificante para evitar falsos positivos en chats lentos.
            </span>
          </div>

          {/* Min Unique Chatters (Anti-Spam) */}
          <div className="flex flex-col gap-1.5 p-3 rounded-lg border bg-card/60">
            <label className="font-semibold text-foreground flex items-center justify-between">
              <span>Usuarios Únicos (Anti-Spam)</span>
              <span className="font-mono text-purple-600 dark:text-purple-400 font-bold">
                {minChatters} usuarios
              </span>
            </label>
            <input
              type="range"
              min="1"
              max="15"
              step="1"
              value={minChatters}
              onChange={(e) => setMinChatters(parseInt(e.target.value, 10))}
              className="w-full accent-purple-600 cursor-pointer"
            />
            <span className="text-[10px] text-muted-foreground">
              Requiere que el pico provenga de múltiples personas distintas, bloqueando el spam aislado de 1 o 2 usuarios.
            </span>
          </div>
        </div>
      </div>

      {/* Section 2: Emotion and Viral Moment Score */}
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2.5">
          2. Criterios de Emoción y Puntuación Viral (VMS)
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
          {/* Emotion Burst Ratio */}
          <div className="flex flex-col gap-1.5 p-3 rounded-lg border bg-card/60">
            <label className="font-semibold text-foreground flex items-center justify-between">
              <span>Ratio Ráfaga Emocional</span>
              <span className="font-mono text-amber-600 dark:text-amber-400 font-bold">
                {emotionBurstRatio}%
              </span>
            </label>
            <input
              type="range"
              min="20"
              max="80"
              step="5"
              value={emotionBurstRatio}
              onChange={(e) => setEmotionBurstRatio(parseInt(e.target.value, 10))}
              className="w-full accent-amber-600 cursor-pointer"
            />
            <span className="text-[10px] text-muted-foreground">
              Porcentaje de mensajes con risas (jajaja, KEKW), hype (POG, vamos) o sorpresa (WTF, OMG) que valida un momento aunque el volumen sea moderado.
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
              min="40"
              max="90"
              step="1"
              value={minVmsScore}
              onChange={(e) => setMinVmsScore(parseFloat(e.target.value))}
              className="w-full accent-blue-600 cursor-pointer"
            />
            <span className="text-[10px] text-muted-foreground">
              Corte del Viral Moment Score (0-100) para marcar un momento como candidato destacado (&ge;70 pts recomendado).
            </span>
          </div>

          {/* Cooldown Seconds */}
          <div className="flex flex-col gap-1.5 p-3 rounded-lg border bg-card/60">
            <label className="font-semibold text-foreground flex items-center justify-between">
              <span>Cooldown Entre Clips</span>
              <span className="font-mono text-blue-600 dark:text-blue-400 font-bold">
                {cooldown}s
              </span>
            </label>
            <input
              type="range"
              min="15"
              max="120"
              step="5"
              value={cooldown}
              onChange={(e) => setCooldown(parseInt(e.target.value, 10))}
              className="w-full accent-blue-600 cursor-pointer"
            />
            <span className="text-[10px] text-muted-foreground">
              Tiempo mínimo de espera entre dos clips consecutivos para no fragmentar una misma jugada larga.
            </span>
          </div>
        </div>
      </div>

      {/* Section 3: Clip Buffers and Automation */}
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2.5">
          3. Sincronización Temporal de Clips y Automatización
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
          {/* Clip Duration */}
          <div className="flex flex-col gap-1.5 p-3 rounded-lg border bg-card/60">
            <label className="font-semibold text-foreground flex items-center justify-between">
              <span>Duración Nominal</span>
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
              className="w-full accent-emerald-600 cursor-pointer"
            />
            <span className="text-[10px] text-muted-foreground">
              Duración base del fragmento generado (15s a 60s).
            </span>
          </div>

          {/* Lead Time */}
          <div className="flex flex-col gap-1.5 p-3 rounded-lg border bg-card/60">
            <label className="font-semibold text-foreground flex items-center justify-between">
              <span>Lead (Previo al Clímax)</span>
              <span className="font-mono font-bold">{leadSeconds}s</span>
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
              Segundos antes del clímax para captar la jugada completa.
            </span>
          </div>

          {/* Tail Time */}
          <div className="flex flex-col gap-1.5 p-3 rounded-lg border bg-card/60">
            <label className="font-semibold text-foreground flex items-center justify-between">
              <span>Tail (Post Clímax)</span>
              <span className="font-mono font-bold">{tailSeconds}s</span>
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
              <span>Auto-Generar Clips</span>
              <input
                type="checkbox"
                checked={autoGen}
                onChange={(e) => setAutoGen(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300 text-purple-600 focus:ring-purple-500 accent-purple-600 cursor-pointer"
              />
            </label>
            <span className="text-[10px] text-muted-foreground mt-1">
              Dispara la creación automática de clips cuando un momento alcance el VMS mínimo.
            </span>
          </div>
        </div>
      </div>

      {/* Save Button */}
      <div className="flex justify-end pt-2">
        <Button
          size="sm"
          onClick={handleSave}
          disabled={updateMutation.isPending}
          className="text-xs h-8 px-4 bg-purple-600 hover:bg-purple-700 text-white font-medium"
        >
          {updateMutation.isPending ? "Guardando..." : "💾 Guardar Configuración del Motor"}
        </Button>
      </div>
    </div>
  );
}

export function SystemSettingsCard() {
  const { data: settings, isPending } = useSystemSettings();

  return (
    <Card className="w-full text-left">
      <CardHeader className="pb-3">
        <CardTitle className="text-xl flex items-center gap-2">
          <span>⚙️ Configuración del Motor y Detección</span>
          <Badge variant="outline" className="text-purple-600 border-purple-500/30 text-xs">
            Parámetros en Tiempo Real
          </Badge>
        </CardTitle>
        <CardDescription>
          Ajuste dinámico de sensibilidad Z-Score, filtros anti-spam, ráfagas de emociones y sincronización de clips.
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
