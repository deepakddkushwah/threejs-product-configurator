/**
 * Generic, product-agnostic configurator types.
 * Designed so additional customizable products (table throws, flags, backdrops, etc.)
 * can register their own ProductDefinition without rewriting UI or services.
 */

export type ProductId = 'custom-canopy-tent';

export type TentSizeId = '5x5' | '6.5x6.5' | '8x8';

export type CanopyPanelId =
  | 'front_roof'
  | 'front_valance'
  | 'right_roof'
  | 'right_valance'
  | 'back_roof'
  | 'back_valance'
  | 'left_roof'
  | 'left_valance';

export type PanelKind = 'roof' | 'valance';
export type TentSide = 'front' | 'right' | 'back' | 'left';

export interface UVPolygonPoint {
  u: number;
  v: number;
}

/**
 * Defines how a 2D panel canvas maps onto a specific GLB model's texture atlas.
 * Each GLB size can have its own calibrated UV bounds and rotation.
 */
export interface UVPanelMapping {
  /** Normalized UV bounding box [0..1] in image space (top-left origin, flipY=false) */
  uMin: number;
  uMax: number;
  vMin: number;
  vMax: number;
  /** Clockwise rotation in radians applied to the upright 2D panel canvas when drawing into UV space */
  rotationRad: number;
  /** Optional polygon clip (e.g. roof triangle) in normalized UV coordinates */
  clipPolygon?: UVPolygonPoint[];
  /** Optional bleed/corner-fill bounds when panel has a custom background color */
  bleedBounds?: {
    uMin: number;
    uMax: number;
    vMin: number;
    vMax: number;
  };
}

export interface ProductSectionDefinition {
  id: CanopyPanelId;
  label: string;
  shortLabel: string;
  side: TentSide;
  kind: PanelKind;
  /** Canonical 2D editor canvas dimensions in pixels */
  canvasWidth: number;
  canvasHeight: number;
  /** Camera preset spherical direction [x, y, z] for focusing 3D view on this panel */
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  description: string;
}

export interface ProductSizeVariant {
  id: TentSizeId;
  name: string;
  dimensionsLabel: string;
  footprintSqFt: number;
  modelUrl: string;
  shopifyVariantId: string;
  sku: string;
  weightLbs: number;
  maxCapacityLabel: string;
  /** UV mapping per logical panel for this specific GLB model */
  uvLayout: Record<CanopyPanelId, UVPanelMapping>;
}

export interface FrameFinishOption {
  id: 'black-steel' | 'white-steel' | 'brushed-aluminum';
  name: string;
  hex: string;
  metalness: number;
  roughness: number;
  description: string;
}

export interface FrameGradeOption {
  id: 'standard-40mm' | 'pro-50mm';
  name: string;
  description: string;
}

export interface AddonOption {
  id: 'roller-bag' | 'weight-bags' | 'rush-production';
  name: string;
  description: string;
  category: 'accessory' | 'service';
}

export interface ColorSwatch {
  id: string;
  name: string;
  hex: string;
}

export interface ProductDefinition {
  id: ProductId;
  name: string;
  subtitle: string;
  description: string;
  warrantyBadge: string;
  leadTimeBadge: string;
  sizes: ProductSizeVariant[];
  sections: ProductSectionDefinition[];
  canopyColors: ColorSwatch[];
  innerLiningColors: ColorSwatch[];
  frameFinishes: FrameFinishOption[];
  frameGrades: FrameGradeOption[];
  addons: AddonOption[];
}

export interface TextElementMeta {
  id: string;
  text: string;
  fontFamily: string;
  fill: string;
  fontSize: number;
}

export interface ImageElementMeta {
  id: string;
  fileName: string;
  width: number;
  height: number;
  tintColor?: string;
}

export interface PanelDesignState {
  panelId: CanopyPanelId;
  /** Optional background color override; null inherits global canopyBaseColor */
  backgroundColor: string | null;
  /** Serialized Fabric.js canvas JSON for exact state persistence & undo/redo */
  fabricJson: Record<string, unknown> | null;
  /** Rendered PNG DataURL of the panel design (transparent background unless backgroundColor set) */
  overlayDataUrl: string | null;
  /** Metadata extracted from Fabric objects for pricing, summary, and PDF */
  textElements: TextElementMeta[];
  imageElements: ImageElementMeta[];
  hasCustomization: boolean;
  updatedAt: string;
}

export interface TentConfiguration {
  configId: string;
  version: string;
  productId: ProductId;
  sizeId: TentSizeId;
  canopyBaseColor: string;
  innerLiningColor: string;
  frameFinishId: FrameFinishOption['id'];
  frameGradeId: FrameGradeOption['id'];
  selectedAddonIds: AddonOption['id'][];
  panels: Record<CanopyPanelId, PanelDesignState>;
  notes: string;
  updatedAt: string;
}
