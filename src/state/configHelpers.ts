import { CANOPY_TENT_PRODUCT } from '../config/canopyProduct';
import {
  AddonOption,
  CanopyPanelId,
  FrameFinishOption,
  FrameGradeOption,
  PanelDesignState,
  TentConfiguration,
  TentSizeId,
} from '../types/configurator';

/**
 * Generates an empty PanelDesignState for a given panel ID.
 */
export function createEmptyPanelDesign(panelId: CanopyPanelId): PanelDesignState {
  return {
    panelId,
    backgroundColor: null,
    fabricJson: null,
    overlayDataUrl: null,
    textElements: [],
    imageElements: [],
    hasCustomization: false,
    updatedAt: new Date().toISOString(),
  };
}

export function createInitialConfiguration(initialSize: TentSizeId = '8x8'): TentConfiguration {
  const panels = {} as Record<CanopyPanelId, PanelDesignState>;
  for (const section of CANOPY_TENT_PRODUCT.sections) {
    panels[section.id] = createEmptyPanelDesign(section.id);
  }

  return {
    configId: `CFG-${Date.now().toString(36).toUpperCase()}`,
    version: '1.0.0',
    productId: CANOPY_TENT_PRODUCT.id,
    sizeId: initialSize,
    canopyBaseColor: '#1E3A8A', // MVP Visuals signature Navy default
    innerLiningColor: '#F1F5F9',
    frameFinishId: 'black-steel',
    frameGradeId: 'standard-40mm',
    selectedAddonIds: [],
    panels,
    notes: '',
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Renders a quick default brand starter graphic onto a panel canvas URL
 * so users can either start from scratch or apply a clean 1-click template.
 */
export function createStarterTemplateConfig(sizeId: TentSizeId): TentConfiguration {
  const base = createInitialConfiguration(sizeId);
  const now = new Date().toISOString();

  const frontRoofCanvas = {
    version: '6.5.1',
    objects: [
      {
        type: 'IText',
        version: '6.5.1',
        originX: 'center',
        originY: 'center',
        left: 500,
        top: 440,
        text: 'YOUR BRAND',
        fontSize: 82,
        fontWeight: 'bold',
        fontFamily: 'Montserrat',
        fill: '#FFFFFF',
        textAlign: 'center',
      },
      {
        type: 'IText',
        version: '6.5.1',
        originX: 'center',
        originY: 'center',
        left: 500,
        top: 545,
        text: 'EVENT CANOPY',
        fontSize: 36,
        fontWeight: 'bold',
        fontFamily: 'Inter',
        fill: '#F59E0B',
        textAlign: 'center',
      },
    ],
  };

  const frontValanceCanvas = {
    version: '6.5.1',
    objects: [
      {
        type: 'IText',
        version: '6.5.1',
        originX: 'center',
        originY: 'center',
        left: 600,
        top: 120,
        text: 'WWW.YOURBRAND.COM  •  CUSTOM EVENTS',
        fontSize: 44,
        fontWeight: 'bold',
        fontFamily: 'Montserrat',
        fill: '#FFFFFF',
        textAlign: 'center',
      },
    ],
  };

  // Render preview data URLs synchronously via offscreen HTMLCanvas so 3D reflects immediately
  const renderTextPreview = (
    w: number,
    h: number,
    lines: { text: string; y: number; size: number; color: string; font: string }[]
  ): string | null => {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const line of lines) {
      ctx.fillStyle = line.color;
      ctx.font = `700 ${line.size}px ${line.font}, sans-serif`;
      ctx.fillText(line.text, w / 2, line.y);
    }
    return c.toDataURL('image/png');
  };

  base.panels.front_roof = {
    panelId: 'front_roof',
    backgroundColor: null,
    fabricJson: frontRoofCanvas,
    overlayDataUrl: renderTextPreview(1000, 720, [
      { text: 'YOUR BRAND', y: 440, size: 82, color: '#FFFFFF', font: 'Montserrat' },
      { text: 'EVENT CANOPY', y: 545, size: 36, color: '#F59E0B', font: 'Inter' },
    ]),
    textElements: [
      { id: 'tmpl-fr-1', text: 'YOUR BRAND', fontFamily: 'Montserrat', fill: '#FFFFFF', fontSize: 82 },
      { id: 'tmpl-fr-2', text: 'EVENT CANOPY', fontFamily: 'Inter', fill: '#F59E0B', fontSize: 36 },
    ],
    imageElements: [],
    hasCustomization: true,
    updatedAt: now,
  };

  base.panels.front_valance = {
    panelId: 'front_valance',
    backgroundColor: '#0F172A',
    fabricJson: frontValanceCanvas,
    overlayDataUrl: renderTextPreview(1200, 240, [
      { text: 'WWW.YOURBRAND.COM  •  CUSTOM EVENTS', y: 120, size: 44, color: '#FFFFFF', font: 'Montserrat' },
    ]),
    textElements: [
      {
        id: 'tmpl-fv-1',
        text: 'WWW.YOURBRAND.COM  •  CUSTOM EVENTS',
        fontFamily: 'Montserrat',
        fill: '#FFFFFF',
        fontSize: 44,
      },
    ],
    imageElements: [],
    hasCustomization: true,
    updatedAt: now,
  };

  return base;
}

export type ConfiguratorAction =
  | { type: 'SET_SIZE'; sizeId: TentSizeId }
  | { type: 'SET_CANOPY_COLOR'; color: string }
  | { type: 'SET_INNER_LINING_COLOR'; color: string }
  | { type: 'SET_FRAME_FINISH'; finishId: FrameFinishOption['id'] }
  | { type: 'SET_FRAME_GRADE'; gradeId: FrameGradeOption['id'] }
  | { type: 'TOGGLE_ADDON'; addonId: AddonOption['id'] }
  | { type: 'SET_NOTES'; notes: string }
  | { type: 'UPDATE_PANEL'; panel: PanelDesignState }
  | { type: 'SET_PANEL_BG_COLOR'; panelId: CanopyPanelId; color: string | null }
  | { type: 'CLEAR_PANEL'; panelId: CanopyPanelId }
  | { type: 'COPY_PANEL_DESIGN'; sourcePanelId: CanopyPanelId; targetPanelIds: CanopyPanelId[] }
  | { type: 'LOAD_CONFIGURATION'; config: TentConfiguration }
  | { type: 'RESET_ALL' };
