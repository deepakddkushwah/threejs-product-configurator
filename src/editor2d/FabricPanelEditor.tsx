import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as fabric from 'fabric';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  ArrowDown,
  ArrowUp,
  Copy,
  ImagePlus,
  Palette,
  Redo2,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import { useConfigurator } from '../state/useConfiguratorStore';
import { ImageElementMeta, PanelDesignState, TextElementMeta } from '../types/configurator';

const FONT_FAMILIES = [
  { label: 'Montserrat', value: 'Montserrat' },
  { label: 'Inter', value: 'Inter' },
  { label: 'Oswald', value: 'Oswald' },
  { label: 'Playfair Display', value: 'Playfair Display' },
];

const QUICK_TEXT_COLORS = [
  '#FFFFFF',
  '#0F172A',
  '#F59E0B',
  '#EF4444',
  '#2563EB',
  '#10B981',
];

const SERIALIZED_EXTRA_PROPS = ['customId', 'fileName', 'tintColor'];

type CustomFabricObject = fabric.FabricObject & {
  customId?: string;
  fileName?: string;
  tintColor?: string;
};

type CustomFabricImage = fabric.FabricImage & {
  customId?: string;
  fileName?: string;
  tintColor?: string;
};

function createSampleLogoDataUrl(): string {
  const c = document.createElement('canvas');
  c.width = 360;
  c.height = 360;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  // Crisp vector-style shield/star emblem
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.arc(180, 180, 150, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 14;
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  const spikes = 5;
  const outerR = 88;
  const innerR = 40;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / spikes - Math.PI / 2;
    const x = 180 + Math.cos(angle) * r;
    const y = 180 + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  return c.toDataURL('image/png');
}

export const FabricPanelEditor: React.FC = () => {
  const {
    product,
    configuration,
    activePanelId,
    activeSection,
    updatePanelDesign,
    setPanelBackgroundColor,
    clearPanel,
    copyPanelToMatchingKind,
  } = useConfigurator();

  const activePanelState = configuration.panels[activePanelId];
  const effectiveBgColor = activePanelState.backgroundColor ?? configuration.canopyBaseColor;

  const stageWrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const fabricRef = useRef<fabric.Canvas | null>(null);

  const isRestoringRef = useRef(false);
  const syncTimerRef = useRef<number | null>(null);
  const lastLoadedPanelKeyRef = useRef<string>('');
  const activePanelBgRef = useRef<string | null>(activePanelState.backgroundColor);
  activePanelBgRef.current = activePanelState.backgroundColor;

  // History per panel ID
  const historyRef = useRef<Record<string, { undo: string[]; redo: string[] }>>({});
  const [historyCounts, setHistoryCounts] = useState({ undo: 0, redo: 0 });

  const [selectedKind, setSelectedKind] = useState<'none' | 'text' | 'image'>('none');
  const [textProps, setTextProps] = useState({
    text: '',
    fontFamily: 'Montserrat',
    fill: '#FFFFFF',
    fontSize: 56,
    fontWeight: 'bold',
  });
  const [imageProps, setImageProps] = useState({
    fileName: '',
    tintColor: '',
    opacity: 1,
  });
  const [copiedNotice, setCopiedNotice] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const syncToStore = useCallback(
    (pushHistory = true) => {
      const canvas = fabricRef.current;
      if (!canvas || isRestoringRef.current) return;

      const objects = canvas.getObjects() as CustomFabricObject[];
      const textElements: TextElementMeta[] = [];
      const imageElements: ImageElementMeta[] = [];

      objects.forEach((obj, idx) => {
        const objId = obj.customId || `el_${idx}_${Date.now()}`;
        obj.customId = objId;

        if (obj instanceof fabric.IText || obj instanceof fabric.Textbox) {
          textElements.push({
            id: objId,
            text: obj.text || '',
            fontFamily: obj.fontFamily || 'Inter',
            fill: typeof obj.fill === 'string' ? obj.fill : '#FFFFFF',
            fontSize: Math.round((obj.fontSize || 40) * (obj.scaleY || 1)),
          });
        } else if (obj instanceof fabric.FabricImage) {
          const customImg = obj as CustomFabricImage;
          imageElements.push({
            id: objId,
            fileName: customImg.fileName || 'Uploaded Logo',
            width: Math.round(obj.getScaledWidth()),
            height: Math.round(obj.getScaledHeight()),
            tintColor: customImg.tintColor,
          });
        }
      });

      const fabricJson = canvas.toObject(SERIALIZED_EXTRA_PROPS) as Record<string, unknown>;
      const overlayDataUrl =
        objects.length > 0 ? canvas.toDataURL({ format: 'png', multiplier: 1 }) : null;

      if (pushHistory) {
        const panelHist = historyRef.current[activePanelId] ?? { undo: [], redo: [] };
        const serialized = JSON.stringify(fabricJson);
        if (panelHist.undo[panelHist.undo.length - 1] !== serialized) {
          panelHist.undo.push(serialized);
          if (panelHist.undo.length > 25) panelHist.undo.shift();
          panelHist.redo = [];
          historyRef.current[activePanelId] = panelHist;
          setHistoryCounts({ undo: panelHist.undo.length, redo: 0 });
        }
      }

      const nextPanel: PanelDesignState = {
        panelId: activePanelId,
        backgroundColor: activePanelBgRef.current,
        fabricJson,
        overlayDataUrl,
        textElements,
        imageElements,
        hasCustomization:
          objects.length > 0 || activePanelBgRef.current !== null,
        updatedAt: new Date().toISOString(),
      };

      lastLoadedPanelKeyRef.current = `${activePanelId}:${nextPanel.updatedAt}`;
      updatePanelDesign(nextPanel);
    },
    [activePanelId, updatePanelDesign]
  );

  const syncToStoreRef = useRef(syncToStore);
  syncToStoreRef.current = syncToStore;

  const scheduleSync = useCallback(
    (pushHistory: boolean, delayMs = 70) => {
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = window.setTimeout(() => {
        syncTimerRef.current = null;
        syncToStoreRef.current(pushHistory);
      }, delayMs);
    },
    []
  );

  const refreshSelectionInspector = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) {
      setSelectedKind('none');
      return;
    }
    const active = canvas.getActiveObject() as CustomFabricObject | undefined;
    if (!active) {
      setSelectedKind('none');
      return;
    }
    if (active instanceof fabric.IText || active instanceof fabric.Textbox) {
      setSelectedKind('text');
      setTextProps({
        text: active.text || '',
        fontFamily: active.fontFamily || 'Montserrat',
        fill: typeof active.fill === 'string' ? active.fill : '#FFFFFF',
        fontSize: active.fontSize || 56,
        fontWeight: String(active.fontWeight || 'bold'),
      });
    } else if (active instanceof fabric.FabricImage) {
      const customImg = active as CustomFabricImage;
      setSelectedKind('image');
      setImageProps({
        fileName: customImg.fileName || 'Uploaded Logo',
        tintColor: customImg.tintColor || '',
        opacity: active.opacity ?? 1,
      });
    } else {
      setSelectedKind('none');
    }
  }, []);

  // Initialize Fabric.js canvas whenever logical dimensions (roof vs valance) or activePanelId changes
  useEffect(() => {
    const el = canvasElRef.current;
    if (!el) return;

    const canvas = new fabric.Canvas(el, {
      width: activeSection.canvasWidth,
      height: activeSection.canvasHeight,
      backgroundColor: 'transparent',
      preserveObjectStacking: true,
      selectionColor: 'rgba(37, 99, 235, 0.14)',
      selectionBorderColor: '#2563EB',
      selectionLineWidth: 2,
    });

    fabricRef.current = canvas;

    // Responsive CSS scaling while preserving crisp logical coordinates
    const updateCssScale = () => {
      const wrapper = stageWrapperRef.current;
      if (!wrapper) return;
      const availW = Math.max(240, wrapper.clientWidth - 24);
      const maxH = activeSection.kind === 'roof' ? 320 : 170;
      const scale = Math.min(availW / activeSection.canvasWidth, maxH / activeSection.canvasHeight, 1);
      const cssW = Math.round(activeSection.canvasWidth * scale);
      const cssH = Math.round(activeSection.canvasHeight * scale);
      canvas.setDimensions({ width: `${cssW}px`, height: `${cssH}px` }, { cssOnly: true });
    };

    updateCssScale();
    const ro = new ResizeObserver(updateCssScale);
    if (stageWrapperRef.current) ro.observe(stageWrapperRef.current);

    // Load existing panel JSON into Fabric canvas
    const loadPanelState = async () => {
      isRestoringRef.current = true;
      try {
        canvas.clear();
        canvas.backgroundColor = 'transparent';
        if (activePanelState.fabricJson) {
          await canvas.loadFromJSON(activePanelState.fabricJson);
        }
        canvas.renderAll();

        // Seed history for this panel if empty
        if (!historyRef.current[activePanelId]) {
          const initialJson = JSON.stringify(canvas.toObject(SERIALIZED_EXTRA_PROPS));
          historyRef.current[activePanelId] = { undo: [initialJson], redo: [] };
        }
        const h = historyRef.current[activePanelId];
        setHistoryCounts({ undo: h.undo.length, redo: h.redo.length });
      } finally {
        isRestoringRef.current = false;
        refreshSelectionInspector();
      }
    };

    void loadPanelState();

    // Wire Fabric events for real-time 2D -> 3D sync
    canvas.on('selection:created', refreshSelectionInspector);
    canvas.on('selection:updated', refreshSelectionInspector);
    canvas.on('selection:cleared', refreshSelectionInspector);

    canvas.on('object:moving', () => scheduleSync(false, 80));
    canvas.on('object:scaling', () => scheduleSync(false, 80));
    canvas.on('object:rotating', () => scheduleSync(false, 80));
    canvas.on('object:modified', () => {
      refreshSelectionInspector();
      scheduleSync(true, 10);
    });
    canvas.on('text:changed', () => {
      refreshSelectionInspector();
      scheduleSync(true, 90);
    });
    canvas.on('object:added', () => {
      if (!isRestoringRef.current) scheduleSync(true, 20);
    });
    canvas.on('object:removed', () => {
      if (!isRestoringRef.current) {
        refreshSelectionInspector();
        scheduleSync(true, 20);
      }
    });

    return () => {
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
        syncToStoreRef.current(true);
      }
      ro.disconnect();
      canvas.dispose();
      fabricRef.current = null;
    };
    // Intentionally re-init cleanly on panel switch so dimensions & history are exact
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePanelId, activeSection.canvasWidth, activeSection.canvasHeight]);

  // Handle external updates (e.g., Copy to All Roofs, Apply Starter Template, Reset All)
  useEffect(() => {
    const key = `${activePanelId}:${activePanelState.updatedAt}`;
    if (key === lastLoadedPanelKeyRef.current) return;
    const canvas = fabricRef.current;
    if (!canvas) return;

    let cancelled = false;
    isRestoringRef.current = true;
    (async () => {
      try {
        canvas.clear();
        canvas.backgroundColor = 'transparent';
        if (activePanelState.fabricJson) {
          await canvas.loadFromJSON(activePanelState.fabricJson);
        }
        if (!cancelled) {
          canvas.renderAll();
          lastLoadedPanelKeyRef.current = key;
          refreshSelectionInspector();
        }
      } finally {
        isRestoringRef.current = false;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activePanelId, activePanelState.updatedAt, activePanelState.fabricJson, refreshSelectionInspector]);

  // Keyboard delete shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const canvas = fabricRef.current;
      if (!canvas) return;
      const active = canvas.getActiveObject();
      if (!active) return;
      if (active instanceof fabric.IText && active.isEditing) return;

      e.preventDefault();
      canvas.remove(active);
      canvas.discardActiveObject();
      canvas.requestRenderAll();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleAddText = () => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    const isRoof = activeSection.kind === 'roof';
    const textObj = new fabric.IText('CUSTOM TEXT', {
      left: activeSection.canvasWidth / 2,
      top: isRoof ? activeSection.canvasHeight * 0.65 : activeSection.canvasHeight / 2,
      originX: 'center',
      originY: 'center',
      fontFamily: 'Montserrat',
      fontWeight: 'bold',
      fontSize: isRoof ? 68 : 48,
      fill: effectiveBgColor.toUpperCase() === '#FFFFFF' ? '#0F172A' : '#FFFFFF',
      textAlign: 'center',
    }) as CustomFabricObject;

    textObj.customId = `txt_${Date.now()}`;
    canvas.add(textObj);
    canvas.setActiveObject(textObj);
    canvas.requestRenderAll();
    refreshSelectionInspector();
  };

  const insertImageDataUrl = async (dataUrl: string, fileName: string) => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    const img = (await fabric.FabricImage.fromURL(dataUrl)) as CustomFabricObject;
    img.customId = `img_${Date.now()}`;
    img.fileName = fileName;

    const maxTargetW = activeSection.canvasWidth * 0.42;
    const maxTargetH = activeSection.canvasHeight * 0.52;
    const rawW = img.width || 200;
    const rawH = img.height || 200;
    const scale = Math.min(maxTargetW / rawW, maxTargetH / rawH, 1.5);

    img.set({
      left: activeSection.canvasWidth / 2,
      top:
        activeSection.kind === 'roof'
          ? activeSection.canvasHeight * 0.6
          : activeSection.canvasHeight / 2,
      originX: 'center',
      originY: 'center',
      scaleX: scale,
      scaleY: scale,
    });

    canvas.add(img);
    canvas.setActiveObject(img);
    canvas.requestRenderAll();
    refreshSelectionInspector();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void insertImageDataUrl(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleInsertSampleLogo = () => {
    const url = createSampleLogoDataUrl();
    if (url) {
      void insertImageDataUrl(url, 'demo-emblem-logo.png');
    }
  };

  const updateSelectedText = (patch: Partial<typeof textProps>) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active || !(active instanceof fabric.IText || active instanceof fabric.Textbox)) return;

    if (patch.text !== undefined) active.set('text', patch.text);
    if (patch.fontFamily !== undefined) active.set('fontFamily', patch.fontFamily);
    if (patch.fill !== undefined) active.set('fill', patch.fill);
    if (patch.fontSize !== undefined) active.set('fontSize', patch.fontSize);
    if (patch.fontWeight !== undefined) active.set('fontWeight', patch.fontWeight);

    setTextProps((prev) => ({ ...prev, ...patch }));
    canvas.requestRenderAll();
    scheduleSync(true, 60);
  };

  const updateSelectedImageTint = (tintColor: string) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject() as CustomFabricObject | undefined;
    if (!active || !(active instanceof fabric.FabricImage)) return;

    const customImg = active as CustomFabricImage;
    customImg.tintColor = tintColor || undefined;
    active.filters = tintColor
      ? [
          new fabric.filters.BlendColor({
            color: tintColor,
            mode: 'tint',
            alpha: 0.85,
          }),
        ]
      : [];
    active.applyFilters();
    setImageProps((prev) => ({ ...prev, tintColor }));
    canvas.requestRenderAll();
    scheduleSync(true, 40);
  };

  const updateSelectedImageOpacity = (opacity: number) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active || !(active instanceof fabric.FabricImage)) return;

    active.set('opacity', opacity);
    setImageProps((prev) => ({ ...prev, opacity }));
    canvas.requestRenderAll();
    scheduleSync(true, 60);
  };

  const centerSelected = (axis: 'h' | 'v') => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active) return;
    if (axis === 'h') {
      active.set('left', activeSection.canvasWidth / 2);
    } else {
      active.set(
        'top',
        activeSection.kind === 'roof'
          ? activeSection.canvasHeight * 0.64
          : activeSection.canvasHeight / 2
      );
    }
    active.setCoords();
    canvas.requestRenderAll();
    scheduleSync(true, 20);
  };

  const reorderSelected = (dir: 'up' | 'down') => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active) return;
    if (dir === 'up') canvas.bringObjectForward(active);
    else canvas.sendObjectBackwards(active);
    canvas.requestRenderAll();
    scheduleSync(true, 20);
  };

  const deleteSelected = () => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active) return;
    canvas.remove(active);
    canvas.discardActiveObject();
    canvas.requestRenderAll();
  };

  const handleUndoRedo = async (dir: 'undo' | 'redo') => {
    const canvas = fabricRef.current;
    const hist = historyRef.current[activePanelId];
    if (!canvas || !hist) return;

    if (dir === 'undo' && hist.undo.length <= 1) return;
    if (dir === 'redo' && hist.redo.length === 0) return;

    isRestoringRef.current = true;
    try {
      let targetJsonStr: string | undefined;
      if (dir === 'undo') {
        const current = hist.undo.pop();
        if (current) hist.redo.push(current);
        targetJsonStr = hist.undo[hist.undo.length - 1];
      } else {
        targetJsonStr = hist.redo.pop();
        if (targetJsonStr) hist.undo.push(targetJsonStr);
      }
      if (targetJsonStr) {
        canvas.clear();
        canvas.backgroundColor = 'transparent';
        await canvas.loadFromJSON(JSON.parse(targetJsonStr));
        canvas.renderAll();
      }
      setHistoryCounts({ undo: hist.undo.length, redo: hist.redo.length });
    } finally {
      isRestoringRef.current = false;
      refreshSelectionInspector();
      syncToStore(false);
    }
  };

  const handleCopyAllMatching = () => {
    copyPanelToMatchingKind(activePanelId);
    setCopiedNotice(true);
    window.setTimeout(() => setCopiedNotice(false), 2000);
  };

  const handleClearPanel = () => {
    const canvas = fabricRef.current;
    if (canvas) {
      isRestoringRef.current = true;
      canvas.clear();
      canvas.backgroundColor = 'transparent';
      canvas.renderAll();
      isRestoringRef.current = false;
    }
    const hist = historyRef.current[activePanelId] ?? { undo: [], redo: [] };
    const emptySerialized = JSON.stringify(
      canvas ? canvas.toObject(SERIALIZED_EXTRA_PROPS) : { version: '6.9.1', objects: [] }
    );
    if (hist.undo[hist.undo.length - 1] !== emptySerialized) {
      hist.undo.push(emptySerialized);
      hist.redo = [];
      historyRef.current[activePanelId] = hist;
      setHistoryCounts({ undo: hist.undo.length, redo: 0 });
    }
    clearPanel(activePanelId);
    setSelectedKind('none');
  };

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900">{activeSection.label}</h3>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
              {activeSection.kind}
            </span>
          </div>
          <p className="text-xs text-slate-500">{activeSection.description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleAddText}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            <Type className="h-3.5 w-3.5" />
            Add Text
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50"
          >
            <ImagePlus className="h-3.5 w-3.5 text-blue-600" />
            Upload Logo
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/svg+xml,image/webp"
            onChange={handleFileUpload}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleInsertSampleLogo}
            className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-blue-400 hover:bg-blue-50/40 hover:text-blue-700"
            title="Insert a sample emblem logo to test image positioning & recoloring"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Sample Logo
          </button>

          <div className="mx-0.5 h-5 w-px bg-slate-200" />

          <button
            type="button"
            onClick={() => void handleUndoRedo('undo')}
            disabled={historyCounts.undo <= 1}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-100 disabled:opacity-35"
            title="Undo"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void handleUndoRedo('redo')}
            disabled={historyCounts.redo === 0}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-100 disabled:opacity-35"
            title="Redo"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={handleCopyAllMatching}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
            title={`Apply this design to all 4 ${activeSection.kind} panels`}
          >
            <Copy className="h-3.5 w-3.5" />
            {copiedNotice
              ? 'Applied!'
              : `Apply to All ${activeSection.kind === 'roof' ? 'Roofs' : 'Valances'}`}
          </button>

          <button
            type="button"
            onClick={handleClearPanel}
            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50"
            title="Clear all elements on this panel"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>
      </div>

      {/* Canvas Stage */}
      <div
        ref={stageWrapperRef}
        className="relative flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-100/80 p-3"
      >
        <div
          className="relative overflow-hidden rounded-lg shadow-sm ring-1 ring-slate-300/80 transition-colors"
          style={{ backgroundColor: effectiveBgColor }}
        >
          {/* Non-interactive Print Safe-Zone SVG Guide */}
          {activeSection.kind === 'roof' ? (
            <svg
              viewBox={`0 0 ${activeSection.canvasWidth} ${activeSection.canvasHeight}`}
              className="pointer-events-none absolute inset-0 z-10 h-full w-full"
              preserveAspectRatio="none"
            >
              {/* Mask outside triangle lightly so designer sees physical roof cut */}
              <polygon
                points={`0,0 ${activeSection.canvasWidth / 2},0 0,${activeSection.canvasHeight}`}
                fill="rgba(15, 23, 42, 0.34)"
              />
              <polygon
                points={`${activeSection.canvasWidth / 2},0 ${activeSection.canvasWidth},0 ${activeSection.canvasWidth},${activeSection.canvasHeight}`}
                fill="rgba(15, 23, 42, 0.34)"
              />
              <polygon
                points={`${activeSection.canvasWidth / 2},8 ${activeSection.canvasWidth - 8},${activeSection.canvasHeight - 8} 8,${activeSection.canvasHeight - 8}`}
                fill="none"
                stroke="rgba(255,255,255,0.75)"
                strokeWidth="3"
                strokeDasharray="10 8"
              />
            </svg>
          ) : (
            <div className="pointer-events-none absolute inset-2 z-10 rounded border border-dashed border-white/60" />
          )}

          <canvas ref={canvasElRef} />
        </div>

        <div className="mt-2 flex w-full flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>
            Drag, resize handles, or double-click text to edit inline • Syncs live to 3D
          </span>
          <div className="flex items-center gap-1.5">
            <Palette className="h-3.5 w-3.5 text-slate-400" />
            <span>Panel BG:</span>
            <button
              type="button"
              onClick={() => setPanelBackgroundColor(activePanelId, null)}
              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition ${
                activePanelState.backgroundColor === null
                  ? 'bg-slate-800 text-white'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
              }`}
            >
              Inherit
            </button>
            {product.canopyColors.slice(0, 6).map((swatch) => (
              <button
                key={swatch.id}
                type="button"
                onClick={() => setPanelBackgroundColor(activePanelId, swatch.hex)}
                className={`h-4 w-4 rounded-full border transition ${
                  activePanelState.backgroundColor === swatch.hex
                    ? 'scale-110 ring-2 ring-blue-600 ring-offset-1'
                    : 'border-slate-300 hover:scale-105'
                }`}
                style={{ backgroundColor: swatch.hex }}
                title={`Set ${activeSection.shortLabel} background to ${swatch.name}`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Contextual Active Element Controls */}
      {selectedKind === 'none' && (
        <div className="flex items-center justify-between rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-500">
          <span>
            Click an object on the canvas to adjust color, font, size, alignment, or press{' '}
            <strong className="text-slate-700">Add Text / Upload Logo</strong> above.
          </span>
        </div>
      )}

      {selectedKind === 'text' && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-blue-100 bg-blue-50/50 p-2.5">
          <input
            type="text"
            value={textProps.text}
            onChange={(e) => updateSelectedText({ text: e.target.value })}
            placeholder="Text content"
            className="min-w-[140px] flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-900 focus:border-blue-500 focus:outline-none"
          />

          <select
            value={textProps.fontFamily}
            onChange={(e) => updateSelectedText({ fontFamily: e.target.value })}
            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            {FONT_FAMILIES.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-0.5">
            <span className="text-[11px] text-slate-500">Size</span>
            <input
              type="number"
              min={14}
              max={160}
              value={textProps.fontSize}
              onChange={(e) =>
                updateSelectedText({ fontSize: Math.max(12, Number(e.target.value) || 24) })
              }
              className="w-12 text-xs font-semibold text-slate-900 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1">
            {QUICK_TEXT_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => updateSelectedText({ fill: hex })}
                className={`h-5 w-5 rounded-full border ${
                  textProps.fill.toUpperCase() === hex ? 'ring-2 ring-blue-600 ring-offset-1' : 'border-slate-300'
                }`}
                style={{ backgroundColor: hex }}
                title={`Text color ${hex}`}
              />
            ))}
            <input
              type="color"
              value={textProps.fill}
              onChange={(e) => updateSelectedText({ fill: e.target.value })}
              className="h-6 w-6 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
              title="Custom text color"
            />
          </div>

          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => centerSelected('h')}
              className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100"
              title="Center Horizontally"
            >
              <AlignCenterHorizontal className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => centerSelected('v')}
              className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100"
              title="Center Vertically"
            >
              <AlignCenterVertical className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => reorderSelected('up')}
              className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100"
              title="Bring Forward"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => reorderSelected('down')}
              className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100"
              title="Send Backward"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={deleteSelected}
              className="rounded border border-red-200 bg-white p-1 text-red-600 hover:bg-red-50"
              title="Delete Selected Element"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {selectedKind === 'image' && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-indigo-100 bg-indigo-50/50 p-2.5">
          <span className="max-w-[140px] truncate text-xs font-semibold text-slate-800">
            {imageProps.fileName}
          </span>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-600">Tint:</span>
            <button
              type="button"
              onClick={() => updateSelectedImageTint('')}
              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                !imageProps.tintColor
                  ? 'bg-slate-800 text-white'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200'
              }`}
            >
              Original
            </button>
            {QUICK_TEXT_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => updateSelectedImageTint(hex)}
                className={`h-4 w-4 rounded-full border ${
                  imageProps.tintColor.toUpperCase() === hex
                    ? 'ring-2 ring-blue-600 ring-offset-1'
                    : 'border-slate-300'
                }`}
                style={{ backgroundColor: hex }}
                title={`Tint image ${hex}`}
              />
            ))}
          </div>

          <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
            Opacity
            <input
              type="range"
              min={0.2}
              max={1}
              step={0.05}
              value={imageProps.opacity}
              onChange={(e) => updateSelectedImageOpacity(Number(e.target.value))}
              className="w-20 accent-blue-600"
            />
          </label>

          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => centerSelected('h')}
              className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100"
              title="Center Horizontally"
            >
              <AlignCenterHorizontal className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => centerSelected('v')}
              className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100"
              title="Center Vertically"
            >
              <AlignCenterVertical className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => reorderSelected('up')}
              className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100"
              title="Bring Forward"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => reorderSelected('down')}
              className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100"
              title="Send Backward"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={deleteSelected}
              className="rounded border border-red-200 bg-white p-1 text-red-600 hover:bg-red-50"
              title="Delete Selected Image"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
