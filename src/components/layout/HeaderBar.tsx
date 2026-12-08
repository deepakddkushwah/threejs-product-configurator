import React, { useRef, useState } from 'react';
import {
  Box,
  Columns2,
  Download,
  FileJson,
  Layers,
  ShoppingBag,
  Upload,
} from 'lucide-react';
import { useConfigurator, WorkspaceViewMode } from '../../state/useConfiguratorStore';
import { TentConfiguration } from '../../types/configurator';

interface HeaderBarProps {
  isEmbedded: boolean;
  hideHeader: boolean;
  onExportPdf: () => void;
  isExportingPdf: boolean;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  isEmbedded,
  hideHeader,
  onExportPdf,
  isExportingPdf,
}) => {
  const {
    product,
    configuration,
    viewMode,
    setViewMode,
    cart,
    setCartOpen,
    loadConfiguration,
  } = useConfigurator();

  const jsonImportRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  if (hideHeader) return null;

  const handleExportJson = () => {
    const cleanExport = {
      ...configuration,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(cleanExport, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tent-config-${configuration.sizeId}-${configuration.configId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as TentConfiguration;
        if (
          parsed &&
          typeof parsed === 'object' &&
          parsed.panels &&
          (parsed.sizeId === '5x5' || parsed.sizeId === '6.5x6.5' || parsed.sizeId === '8x8')
        ) {
          loadConfiguration(parsed);
        } else {
          setImportError('Invalid configuration schema: missing panels or valid tent sizeId.');
        }
      } catch {
        setImportError('Unable to parse configuration JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const viewModes: { id: WorkspaceViewMode; label: string; icon: React.ReactNode }[] = [
    { id: 'split', label: 'Split View', icon: <Columns2 className="h-3.5 w-3.5" /> },
    { id: '3d', label: '3D Preview', icon: <Box className="h-3.5 w-3.5" /> },
    { id: '2d', label: '2D Editor', icon: <Layers className="h-3.5 w-3.5" /> },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1640px] flex-wrap items-center justify-between gap-3 px-4 py-2.5">
        {/* Brand Title */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-xs font-extrabold tracking-tight text-white shadow-sm">
            MVP
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold tracking-tight text-slate-900 sm:text-base">
                {product.name}
              </h1>
              {isEmbedded && (
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 ring-1 ring-blue-200">
                  Embedded Mode
                </span>
              )}
            </div>
            <p className="hidden text-[11px] text-slate-500 sm:block">
              {product.subtitle} • {product.warrantyBadge} • {product.leadTimeBadge}
            </p>
          </div>
        </div>

        {/* Center View Switcher (2D / 3D / Split) */}
        <div className="flex items-center rounded-xl border border-slate-200 bg-slate-100/80 p-1">
          {viewModes.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setViewMode(m.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                viewMode === m.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {m.icon}
              <span>{m.label}</span>
            </button>
          ))}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            title="Export structured configuration JSON"
          >
            <FileJson className="h-3.5 w-3.5 text-slate-500" />
            <span className="hidden sm:inline">JSON</span>
          </button>

          <button
            type="button"
            onClick={() => jsonImportRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            title="Import saved configuration JSON"
          >
            <Upload className="h-3.5 w-3.5 text-slate-500" />
            <span className="hidden sm:inline">Import</span>
          </button>
          <input
            ref={jsonImportRef}
            type="file"
            accept="application/json"
            onChange={handleImportJson}
            className="hidden"
          />

          <button
            type="button"
            onClick={onExportPdf}
            disabled={isExportingPdf}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5 text-blue-600" />
            <span className="hidden sm:inline">
              {isExportingPdf ? 'Generating…' : 'Config PDF'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="relative inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>Cart</span>
            <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-blue-500 px-1 text-[10px] font-bold text-white">
              {cart?.itemCount ?? 0}
            </span>
          </button>
        </div>
      </div>
      {importError && (
        <div className="border-t border-red-200 bg-red-50 px-4 py-1.5 text-xs text-red-700 flex items-center justify-between">
          <span>{importError}</span>
          <button type="button" onClick={() => setImportError(null)} className="font-bold underline">
            Dismiss
          </button>
        </div>
      )}
    </header>
  );
};
