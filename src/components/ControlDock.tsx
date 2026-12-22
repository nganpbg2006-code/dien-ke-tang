import { useEffect, useState } from 'react';
import {
  Cable,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Magnet,
  RotateCcw,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  computeGalvanometerPhysics,
  type CameraPresetId,
  type CoilTurns,
  type SimulationParams,
} from '../scene/constants';

interface ControlDockProps {
  params: SimulationParams;
  activePreset: CameraPresetId;
  onChangeParams: (next: Partial<SimulationParams>) => void;
  onSelectPreset: (id: CameraPresetId) => void;
  onResetAll: () => void;
}

const TURN_OPTIONS: { value: CoilTurns; label: string }[] = [
  { value: 0, label: 'Tắt' },
  { value: 100, label: '100 vòng' },
  { value: 200, label: '200 vòng' },
];

const PRESET_LIST = Object.values(CAMERA_PRESETS);

export function ControlDock({
  params,
  activePreset,
  onChangeParams,
  onSelectPreset,
  onResetAll,
}: ControlDockProps) {
  const [collapsed, setCollapsed] = useState(false);

  // Keyboard shortcut 'H' to toggle HUD visibility
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const readout = computeGalvanometerPhysics(
    params.turns,
    params.currentMa,
    params.baseRotationDeg
  );

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center px-3 pb-4">
      {/* Collapse / expand handle attached cleanly to top edge of the dock */}
      <button
        type="button"
        onClick={() => setCollapsed((prev) => !prev)}
        className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-t-lg rounded-b-sm border border-slate-900/15 bg-[rgba(248,250,252,0.94)] px-3 py-1 text-xs font-medium text-slate-700 shadow-sm transition-colors hover:bg-white hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b85c24] whitespace-nowrap shrink-0"
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Hiện bảng điều khiển' : 'Ẩn bảng điều khiển'}
      >
        {collapsed ? (
          <>
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hiện điều khiển</span>
          </>
        ) : (
          <>
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ẩn điều khiển</span>
          </>
        )}
      </button>

      {/* Main unified bottom dock (no backdrop-filter over WebGL canvas) */}
      <div
        className={`pointer-events-auto w-full max-w-[940px] rounded-xl border border-slate-900/12 bg-[rgba(248,250,252,0.95)] px-4 py-3 shadow-[0_8px_28px_rgba(15,23,42,0.12)] transition-all duration-200 ease-out ${
          collapsed
            ? 'pointer-events-none translate-y-[120%] opacity-0'
            : 'translate-y-0 opacity-100'
        }`}
        style={collapsed ? { display: 'none' } : undefined}
      >
        {/* Row 1: Physics controls + live numeric readout */}
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2.5 border-b border-slate-900/10 pb-2.5">
          {/* Winding selector */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-600 whitespace-nowrap shrink-0">
              Cuộn dây
            </span>
            <div className="inline-flex items-center gap-0.5 rounded-lg bg-slate-200/75 p-0.5">
              {TURN_OPTIONS.map((opt) => {
                const active = params.turns === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChangeParams({ turns: opt.value })}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#b85c24] ${
                      active
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Electric current slider */}
          <div className="flex min-w-[190px] flex-1 items-center gap-2.5">
            <label
              htmlFor="current-slider"
              className="text-xs font-medium text-slate-600 whitespace-nowrap shrink-0"
            >
              Dòng điện
            </label>
            <input
              id="current-slider"
              type="range"
              min={-180}
              max={180}
              step={1}
              value={params.currentMa}
              disabled={params.turns === 0}
              onChange={(e) => onChangeParams({ currentMa: Number(e.target.value) })}
              className="lab-slider w-full disabled:cursor-not-allowed disabled:opacity-40"
            />
            <span className="w-[62px] text-right font-mono text-xs font-semibold tabular-nums text-slate-900 whitespace-nowrap shrink-0">
              {params.turns === 0 ? '0' : `${params.currentMa > 0 ? '+' : ''}${params.currentMa}`} mA
            </span>
          </div>

          {/* Base rotation (alignment) slider */}
          <div className="flex min-w-[140px] items-center gap-2">
            <label
              htmlFor="angle-slider"
              className="text-xs font-medium text-slate-600 whitespace-nowrap shrink-0"
            >
              Xoay đế
            </label>
            <input
              id="angle-slider"
              type="range"
              min={-90}
              max={90}
              step={1}
              value={params.baseRotationDeg}
              onChange={(e) => onChangeParams({ baseRotationDeg: Number(e.target.value) })}
              className="lab-slider w-20"
            />
            <span className="w-[38px] text-right font-mono text-xs font-semibold tabular-nums text-slate-900 whitespace-nowrap shrink-0">
              {params.baseRotationDeg}°
            </span>
          </div>

          {/* Compact unboxed telemetry figures */}
          <div className="flex items-center gap-3 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap shrink-0">
            <div>
              <span className="text-slate-500">θ </span>
              <span className="font-semibold text-[#b85c24]">
                {readout.needleDeflectionDeg.toFixed(1)}°
              </span>
            </div>
            <span className="text-slate-300" aria-hidden="true">
              /
            </span>
            <div>
              <span className="text-slate-500">B </span>
              <span className="font-semibold text-slate-900">
                {Math.abs(readout.bCoilUt).toFixed(1)} µT
              </span>
            </div>
          </div>
        </div>

        {/* Row 2: Camera presets & visual overlays */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-2.5">
          {/* Camera view buttons */}
          <div className="flex items-center gap-1.5">
            <span className="mr-1 text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
              Góc nhìn
            </span>
            {PRESET_LIST.map((preset) => {
              const active = activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset.id)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#b85c24] ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:text-slate-950'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Feature toggles & reset */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChangeParams({ showLeads: !params.showLeads })}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#b85c24] ${
                params.showLeads
                  ? 'border-[#16803c]/40 bg-[#16803c]/10 text-[#126830]'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
              }`}
              aria-pressed={params.showLeads}
            >
              <Cable className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dây nối</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeParams({ showFieldLines: !params.showFieldLines })}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#b85c24] ${
                params.showFieldLines
                  ? 'border-[#b85c24]/40 bg-[#b85c24]/10 text-[#964718]'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
              }`}
              aria-pressed={params.showFieldLines}
            >
              <Magnet className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Từ trường</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeParams({ showLid: !params.showLid })}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#b85c24] ${
                params.showLid
                  ? 'border-slate-400 bg-slate-100 text-slate-900'
                  : 'border-slate-300 bg-white text-slate-600 hover:border-slate-400'
              }`}
              aria-pressed={params.showLid}
            >
              {params.showLid ? (
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Nắp kính</span>
            </button>

            <button
              type="button"
              onClick={onResetAll}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-slate-400 hover:text-slate-950 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#b85c24]"
              title="Đặt lại thông số và góc nhìn"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Đặt lại</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
