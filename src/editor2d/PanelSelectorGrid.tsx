import React from 'react';
import { CheckCircle2, Compass } from 'lucide-react';
import { useConfigurator } from '../state/useConfiguratorStore';
import { CanopyPanelId } from '../types/configurator';

const SIDES: { id: 'front' | 'right' | 'back' | 'left'; label: string }[] = [
  { id: 'front', label: 'Front' },
  { id: 'right', label: 'Right' },
  { id: 'back', label: 'Back' },
  { id: 'left', label: 'Left' },
];

export const PanelSelectorGrid: React.FC = () => {
  const { configuration, activePanelId, setActivePanelId } = useConfigurator();

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="mb-2 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
          <Compass className="h-3.5 w-3.5 text-blue-600" />
          Select Tent Panel (8 Independent Zones)
        </span>
        <span className="text-[11px] text-slate-400">Click any zone to edit &amp; focus 3D</span>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {SIDES.map((side) => {
          const roofId = `${side.id}_roof` as CanopyPanelId;
          const valanceId = `${side.id}_valance` as CanopyPanelId;
          const roofState = configuration.panels[roofId];
          const valState = configuration.panels[valanceId];
          const isRoofActive = activePanelId === roofId;
          const isValActive = activePanelId === valanceId;

          const roofCount = roofState.textElements.length + roofState.imageElements.length;
          const valCount = valState.textElements.length + valState.imageElements.length;

          return (
            <div
              key={side.id}
              className="flex flex-col gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50/70 p-2"
            >
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-700">
                  {side.label}
                </span>
                <span className="text-[10px] text-slate-400">
                  {roofCount + valCount > 0 ? `${roofCount + valCount} item(s)` : 'Blank'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setActivePanelId(roofId, true)}
                className={`flex items-center justify-between rounded-md border px-2 py-1.5 text-left text-xs font-medium transition ${
                  isRoofActive
                    ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/40'
                }`}
              >
                <span className="truncate">Roof Peak</span>
                {roofState.hasCustomization && (
                  <CheckCircle2
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isRoofActive ? 'text-blue-100' : 'text-emerald-500'
                    }`}
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => setActivePanelId(valanceId, true)}
                className={`flex items-center justify-between rounded-md border px-2 py-1.5 text-left text-xs font-medium transition ${
                  isValActive
                    ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/40'
                }`}
              >
                <span className="truncate">Valance</span>
                {valState.hasCustomization && (
                  <CheckCircle2
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isValActive ? 'text-blue-100' : 'text-emerald-500'
                    }`}
                  />
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
