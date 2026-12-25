"use client";

import { useState } from "react";
import { Check, Save } from "lucide-react";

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
    <div className="space-y-6">
      {/* Section 1 */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold text-prussian-blue-950">Detección de picos</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
          <div className="flex flex-col gap-2 rounded-xl bg-dusty-grape-50 p-3.5">
            <label className="flex items-center justify-between font-medium text-prussian-blue-950">
              <span>Umbral de desviación</span>
              <span className="font-mono tabular-nums text-dusty-grape-700">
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
              className="w-full accent-prussian-blue-900 cursor-pointer"
            />
            <span className="text-[11px] text-dusty-grape-600">
              Valores bajos (+1.8σ) detectan más picos; altos (+3.0σ) solo picos extremos.
            </span>
          </div>

          <div className="flex flex-col gap-2 rounded-xl bg-dusty-grape-50 p-3.5">
            <label className="flex items-center justify-between font-medium text-prussian-blue-950">
              <span>Mensajes mínimos (10 s)</span>
              <span className="font-mono tabular-nums text-dusty-grape-700">{minMsgs}</span>
            </label>
            <input
              type="range"
              min="2"
              max="20"
              step="1"
              value={minMsgs}
              onChange={(e) => setMinMsgs(parseInt(e.target.value, 10))}
              className="w-full accent-prussian-blue-900 cursor-pointer"
            />
            <span className="text-[11px] text-dusty-grape-600">
              Cantidad mínima de mensajes en una ventana para considerarla pico.
            </span>
          </div>

          <div className="flex flex-col gap-2 rounded-xl bg-dusty-grape-50 p-3.5">
            <label className="flex items-center justify-between font-medium text-prussian-blue-950">
              <span>Usuarios distintos</span>
              <span className="font-mono tabular-nums text-dusty-grape-700">{minChatters}</span>
            </label>
            <input
              type="range"
              min="1"
              max="15"
              step="1"
              value={minChatters}
              onChange={(e) => setMinChatters(parseInt(e.target.value, 10))}
              className="w-full accent-prussian-blue-900 cursor-pointer"
            />
            <span className="text-[11px] text-dusty-grape-600">
              Evita falsas alarmas causadas por spam de una o dos personas.
            </span>
          </div>
        </div>
      </div>

      {/* Section 2 */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold text-prussian-blue-950">
          Reacciones y puntuación VMS
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
          <div className="flex flex-col gap-2 rounded-xl bg-prussian-blue-50 p-3.5">
            <label className="flex items-center justify-between font-medium text-prussian-blue-950">
              <span>Ráfaga emocional</span>
              <span className="font-mono tabular-nums text-prussian-blue-700">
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
              className="w-full accent-prussian-blue-600 cursor-pointer"
            />
            <span className="text-[11px] text-prussian-blue-700">
              Porcentaje de mensajes con risas, hype o sorpresa que valida el pico.
            </span>
          </div>

          <div className="flex flex-col gap-2 rounded-xl bg-prussian-blue-50 p-3.5">
            <label className="flex items-center justify-between font-medium text-prussian-blue-950">
              <span>Puntuación mínima VMS</span>
              <span className="font-mono tabular-nums text-prussian-blue-700">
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
              className="w-full accent-prussian-blue-600 cursor-pointer"
            />
            <span className="text-[11px] text-prussian-blue-700">
              Puntaje mínimo (0–100) para destacar un momento como candidato a clip.
            </span>
          </div>

          <div className="flex flex-col gap-2 rounded-xl bg-prussian-blue-50 p-3.5">
            <label className="flex items-center justify-between font-medium text-prussian-blue-950">
              <span>Espera entre clips</span>
              <span className="font-mono tabular-nums text-prussian-blue-700">{cooldown} s</span>
            </label>
            <input
              type="range"
              min="15"
              max="120"
              step="5"
              value={cooldown}
              onChange={(e) => setCooldown(parseInt(e.target.value, 10))}
              className="w-full accent-prussian-blue-600 cursor-pointer"
            />
            <span className="text-[11px] text-prussian-blue-700">
              Pausa mínima para no partir una misma jugada larga en dos clips.
            </span>
          </div>
        </div>
      </div>

      {/* Section 3 */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold text-prussian-blue-950">Duración y automatización</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div className="flex flex-col gap-2 rounded-xl bg-pearl-aqua-50 p-3.5">
            <label className="flex items-center justify-between font-medium text-prussian-blue-950">
              <span>Duración base</span>
              <span className="font-mono tabular-nums text-pearl-aqua-700">{clipDuration} s</span>
            </label>
            <input
              type="range"
              min="15"
              max="60"
              step="5"
              value={clipDuration}
              onChange={(e) => setClipDuration(parseInt(e.target.value, 10))}
              className="w-full accent-pearl-aqua-600 cursor-pointer"
            />
            <span className="text-[11px] text-pearl-aqua-800">
              Entre 15 y 60 segundos (máximo permitido en Twitch).
            </span>
          </div>

          <div className="flex flex-col gap-2 rounded-xl bg-pearl-aqua-50 p-3.5">
            <label className="flex items-center justify-between font-medium text-prussian-blue-950">
              <span>Antes del pico</span>
              <span className="font-mono tabular-nums text-pearl-aqua-700">{leadSeconds} s</span>
            </label>
            <input
              type="number"
              min="5"
              max="30"
              value={leadSeconds}
              onChange={(e) => setLeadSeconds(parseInt(e.target.value, 10) || 15)}
              className="h-8 rounded-lg border border-pearl-aqua-200 bg-white px-2.5 text-xs tabular-nums text-prussian-blue-950"
            />
            <span className="text-[11px] text-pearl-aqua-800">
              Margen previo para capturar el inicio de la jugada.
            </span>
          </div>

          <div className="flex flex-col gap-2 rounded-xl bg-pearl-aqua-50 p-3.5">
            <label className="flex items-center justify-between font-medium text-prussian-blue-950">
              <span>Después del pico</span>
              <span className="font-mono tabular-nums text-pearl-aqua-700">{tailSeconds} s</span>
            </label>
            <input
              type="number"
              min="5"
              max="35"
              value={tailSeconds}
              onChange={(e) => setTailSeconds(parseInt(e.target.value, 10) || 20)}
              className="h-8 rounded-lg border border-pearl-aqua-200 bg-white px-2.5 text-xs tabular-nums text-prussian-blue-950"
            />
            <span className="text-[11px] text-pearl-aqua-800">
              Margen posterior para incluir la reacción del streamer.
            </span>
          </div>

          <div className="flex flex-col justify-between gap-2 rounded-xl bg-pearl-aqua-50 p-3.5">
            <label className="flex items-center justify-between font-medium text-prussian-blue-950 cursor-pointer">
              <span>Auto-generar clips</span>
              <input
                type="checkbox"
                checked={autoGen}
                onChange={(e) => setAutoGen(e.target.checked)}
                className="h-4 w-4 accent-prussian-blue-900 cursor-pointer"
              />
            </label>
            <span className="text-[11px] text-pearl-aqua-800">
              Crea el clip automáticamente al superar el VMS mínimo.
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-dusty-grape-100 pt-4">
        {savedSuccess && (
          <span className="inline-flex items-center gap-1.5 text-xs text-pearl-aqua-700">
            <Check className="h-3.5 w-3.5" />
            Cambios guardados
          </span>
        )}
        <Button
          size="sm"
          onClick={handleSave}
          disabled={updateMutation.isPending}
          className="h-9 rounded-xl bg-prussian-blue-900 px-4 text-xs font-medium text-white hover:bg-prussian-blue-800"
        >
          <Save className="h-3.5 w-3.5" />
          {updateMutation.isPending ? "Guardando..." : "Guardar cambios"}
        </Button>
      </div>
    </div>
  );
}

export function SystemSettingsCard() {
  const { data: settings, isPending, isError } = useSystemSettings();

  return (
    <Card className="w-full rounded-2xl border-dusty-grape-100 bg-white">
      <CardHeader className="border-b border-dusty-grape-100 pb-4">
        <CardTitle className="text-base font-semibold text-prussian-blue-950">
          Ajustes de detección
        </CardTitle>
        <CardDescription className="text-xs text-dusty-grape-600">
          Controla qué tan sensible es el detector y la duración predeterminada de cada clip.
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-2">
        {isError ? (
          <div className="py-8 text-center text-sm text-thistle-700">
            No se pudieron cargar los ajustes. Verifica que la base de datos y Redis estén activos.
          </div>
        ) : isPending || !settings ? (
          <div className="py-8 text-center text-sm text-dusty-grape-500">
            Cargando ajustes...
          </div>
        ) : (
          <SettingsForm key={JSON.stringify(settings)} settings={settings} />
        )}
      </CardContent>
    </Card>
  );
}
