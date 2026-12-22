import { useCallback, useState } from 'react';
import { ControlDock } from './components/ControlDock';
import { GalvanometerViewport } from './scene/GalvanometerViewport';
import { type CameraPresetId, type SimulationParams } from './scene/constants';

const INITIAL_PARAMS: SimulationParams = {
  turns: 100,
  currentMa: 0,
  baseRotationDeg: 0,
  showLeads: false,
  showFieldLines: false,
  showLid: true,
};

export default function App() {
  const [params, setParams] = useState<SimulationParams>(INITIAL_PARAMS);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('front');
  const [presetTrigger, setPresetTrigger] = useState(0);

  const handleChangeParams = useCallback((next: Partial<SimulationParams>) => {
    setParams((prev) => ({ ...prev, ...next }));
  }, []);

  const handleSelectPreset = useCallback((id: CameraPresetId) => {
    setActivePreset(id);
    setPresetTrigger((n) => n + 1);
  }, []);

  const handleResetAll = useCallback(() => {
    setParams(INITIAL_PARAMS);
    setActivePreset('front');
    setPresetTrigger((n) => n + 1);
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#dce1e6]">
      {/* Full-bleed 3D WebGL viewport */}
      <GalvanometerViewport
        params={params}
        activePreset={activePreset}
        presetTrigger={presetTrigger}
      />

      {/* Minimal unboxed title block pinned top-left (zero viewport obstruction) */}
      <header className="pointer-events-none fixed top-5 left-6 z-10 max-w-md">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Điện Kế Tang
        </h1>
        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-600">
          <span>QĐ 15/2007/QĐ-BGDĐT</span>
          <span aria-hidden="true">·</span>
          <span>Thiết bị giáo dục Thành Kiên</span>
        </p>
      </header>

      {/* Collapsible bottom control dock */}
      <ControlDock
        params={params}
        activePreset={activePreset}
        onChangeParams={handleChangeParams}
        onSelectPreset={handleSelectPreset}
        onResetAll={handleResetAll}
      />
    </main>
  );
}
