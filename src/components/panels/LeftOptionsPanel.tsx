import React from 'react';
import { Check, Palette, RotateCcw, Ruler, ShieldCheck, Sparkles, Wrench } from 'lucide-react';
import { pricingService } from '../../services/pricingService';
import { useConfigurator } from '../../state/useConfiguratorStore';

export const LeftOptionsPanel: React.FC = () => {
  const {
    product,
    configuration,
    setSize,
    setCanopyBaseColor,
    setInnerLiningColor,
    setFrameFinish,
    setFrameGrade,
    toggleAddon,
    applyStarterTemplate,
    resetAll,
  } = useConfigurator();

  return (
    <aside className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      {/* Quick Actions */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Configure Tent</h2>
          <p className="text-[11px] text-slate-500">Hardware, size &amp; fabric base</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={applyStarterTemplate}
            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700 transition hover:bg-blue-100"
            title="Load sample front roof & valance branding"
          >
            <Sparkles className="h-3 w-3" />
            Demo Design
          </button>
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50"
            title="Reset all panels and options"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>
      </div>

      {/* 1. Tent Size Selector */}
      <section>
        <div className="mb-2 flex items-center justify-between">
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
            <Ruler className="h-3.5 w-3.5 text-blue-600" />
            1. Tent Footprint Size
          </label>
          <span className="text-[10px] font-medium text-slate-400">Preserves artwork</span>
        </div>

        <div className="grid grid-cols-1 gap-2">
          {product.sizes.map((size) => {
            const isSelected = configuration.sizeId === size.id;
            return (
              <button
                key={size.id}
                type="button"
                onClick={() => setSize(size.id)}
                className={`flex items-start justify-between rounded-xl border p-2.5 text-left transition ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                }`}
              >
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-900">{size.name}</span>
                    {size.id === '8x8' && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-800">
                        Popular
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {size.dimensionsLabel} • {size.maxCapacityLabel}
                  </p>
                </div>
                <span
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    isSelected
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-300 bg-white'
                  }`}
                >
                  {isSelected && <Check className="h-2.5 w-2.5" />}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Canopy Base Color */}
      <section>
        <div className="mb-2 flex items-center justify-between">
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
            <Palette className="h-3.5 w-3.5 text-blue-600" />
            2. Canopy Base Color
          </label>
          <span className="font-mono text-[11px] font-semibold text-slate-500">
            {configuration.canopyBaseColor.toUpperCase()}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {product.canopyColors.map((swatch) => {
            const active =
              configuration.canopyBaseColor.toUpperCase() === swatch.hex.toUpperCase();
            return (
              <button
                key={swatch.id}
                type="button"
                onClick={() => setCanopyBaseColor(swatch.hex)}
                title={swatch.name}
                className={`relative h-7 w-7 rounded-full border transition ${
                  active
                    ? 'scale-110 ring-2 ring-blue-600 ring-offset-2'
                    : 'border-slate-300 hover:scale-105'
                }`}
                style={{ backgroundColor: swatch.hex }}
              >
                {active && (
                  <Check
                    className={`mx-auto h-3.5 w-3.5 ${
                      swatch.hex === '#FFFFFF' ? 'text-slate-900' : 'text-white'
                    }`}
                  />
                )}
              </button>
            );
          })}

          <label
            className="flex h-7 cursor-pointer items-center gap-1 rounded-full border border-slate-300 bg-slate-50 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
            title="Pick any custom brand hex color"
          >
            <span>Custom</span>
            <input
              type="color"
              value={configuration.canopyBaseColor}
              onChange={(e) => setCanopyBaseColor(e.target.value)}
              className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
            />
          </label>
        </div>

        {/* Inner Lining */}
        <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-2">
          <span className="text-[11px] font-semibold text-slate-600">Inner Ceiling Lining</span>
          <div className="flex items-center gap-1.5">
            {product.innerLiningColors.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setInnerLiningColor(c.hex)}
                title={c.name}
                className={`h-5 w-5 rounded-full border transition ${
                  configuration.innerLiningColor === c.hex
                    ? 'ring-2 ring-blue-600 ring-offset-1'
                    : 'border-slate-300'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 3. Frame Grade & Finish */}
      <section>
        <label className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
          <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
          3. Frame Hardware
        </label>

        <div className="space-y-1.5">
          {product.frameGrades.map((grade) => {
            const active = configuration.frameGradeId === grade.id;
            const upgPrice = pricingService.getFrameGradeUpgradePrice(grade.id);
            return (
              <button
                key={grade.id}
                type="button"
                onClick={() => setFrameGrade(grade.id)}
                className={`w-full rounded-lg border p-2 text-left transition ${
                  active
                    ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
                  <span>{grade.name}</span>
                  <span className="text-blue-700">
                    {upgPrice > 0 ? `+$${upgPrice}` : 'Included'}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">{grade.description}</p>
              </button>
            );
          })}
        </div>

        <div className="mt-2.5">
          <span className="mb-1.5 block text-[11px] font-semibold text-slate-600">
            Frame Coating (Updates 3D Legs)
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {product.frameFinishes.map((fin) => {
              const active = configuration.frameFinishId === fin.id;
              return (
                <button
                  key={fin.id}
                  type="button"
                  onClick={() => setFrameFinish(fin.id)}
                  className={`flex flex-col items-center gap-1 rounded-lg border p-2 text-center transition ${
                    active
                      ? 'border-blue-600 bg-blue-50/60 ring-1 ring-blue-600'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="h-4 w-4 rounded-full border border-slate-300 shadow-inner"
                    style={{ backgroundColor: fin.hex }}
                  />
                  <span className="text-[10px] font-semibold leading-tight text-slate-700">
                    {fin.name.split(' ').slice(0, 2).join(' ')}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Accessories & Production Speed */}
      <section>
        <label className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
          <Wrench className="h-3.5 w-3.5 text-blue-600" />
          4. Accessories &amp; Turnaround
        </label>

        <div className="space-y-1.5">
          {product.addons.map((addon) => {
            const checked = configuration.selectedAddonIds.includes(addon.id);
            const unitPrice = pricingService.getUnitAddonPrice(addon.id);
            return (
              <label
                key={addon.id}
                className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 transition ${
                  checked
                    ? 'border-blue-600 bg-blue-50/60'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleAddon(addon.id)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900">{addon.name}</span>
                    <span className="text-xs font-bold text-slate-700">+${unitPrice}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500">{addon.description}</p>
                </div>
              </label>
            );
          })}
        </div>
      </section>
    </aside>
  );
};
