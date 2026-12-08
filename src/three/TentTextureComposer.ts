import * as THREE from 'three';
import { CANOPY_TENT_PRODUCT } from '../config/canopyProduct';
import { CanopyPanelId, PanelDesignState, UVPanelMapping } from '../types/configurator';

const ATLAS_SIZE = 2048;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

/**
 * Reusable 2D-to-3D Texture Compositor.
 * Maps independent 2D panel designs onto any GLB model's calibrated UV layout
 * and updates a shared THREE.CanvasTexture in-place.
 */
export class TentTextureComposer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  public readonly texture: THREE.CanvasTexture;
  private readonly imageCache = new Map<string, HTMLImageElement>();
  private renderGeneration = 0;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = ATLAS_SIZE;
    this.canvas.height = ATLAS_SIZE;

    const context = this.canvas.getContext('2d');
    if (!context) {
      throw new Error('Failed to acquire 2D canvas context for texture composition');
    }
    this.ctx = context;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.flipY = false; // GLTF standard UV origin is top-left
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.texture.wrapS = THREE.ClampToEdgeWrapping;
    this.texture.wrapT = THREE.ClampToEdgeWrapping;
  }

  private async resolveImage(dataUrl: string): Promise<HTMLImageElement | null> {
    const cached = this.imageCache.get(dataUrl);
    if (cached) return cached;
    try {
      const img = await loadImage(dataUrl);
      // Bound cache size so rapid dragging never leaks memory
      if (this.imageCache.size > 40) {
        const firstKey = this.imageCache.keys().next().value;
        if (firstKey) this.imageCache.delete(firstKey);
      }
      this.imageCache.set(dataUrl, img);
      return img;
    } catch {
      return null;
    }
  }

  private drawPanel(
    mapping: UVPanelMapping,
    panel: PanelDesignState,
    canopyBaseColor: string,
    overlayImg: HTMLImageElement | null
  ): void {
    const { ctx } = this;
    ctx.save();

    // 1. Clip & fill panel background
    if (mapping.clipPolygon && mapping.clipPolygon.length >= 3) {
      ctx.beginPath();
      mapping.clipPolygon.forEach((pt, idx) => {
        const px = pt.u * ATLAS_SIZE;
        const py = pt.v * ATLAS_SIZE;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.clip();

      if (panel.backgroundColor) {
        ctx.fillStyle = panel.backgroundColor;
        ctx.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);
      }
    } else if (mapping.bleedBounds) {
      const bx = mapping.bleedBounds.uMin * ATLAS_SIZE;
      const by = mapping.bleedBounds.vMin * ATLAS_SIZE;
      const bw = (mapping.bleedBounds.uMax - mapping.bleedBounds.uMin) * ATLAS_SIZE;
      const bh = (mapping.bleedBounds.vMax - mapping.bleedBounds.vMin) * ATLAS_SIZE;

      ctx.fillStyle = panel.backgroundColor ?? canopyBaseColor;
      ctx.fillRect(bx, by, bw, bh);

      ctx.beginPath();
      ctx.rect(bx, by, bw, bh);
      ctx.clip();
    } else if (panel.backgroundColor) {
      const x = mapping.uMin * ATLAS_SIZE;
      const y = mapping.vMin * ATLAS_SIZE;
      const w = (mapping.uMax - mapping.uMin) * ATLAS_SIZE;
      const h = (mapping.vMax - mapping.vMin) * ATLAS_SIZE;
      ctx.fillStyle = panel.backgroundColor;
      ctx.fillRect(x, y, w, h);
    }

    // 2. Draw 2D artwork oriented into UV panel rectangle
    if (overlayImg) {
      const x0 = mapping.uMin * ATLAS_SIZE;
      const x1 = mapping.uMax * ATLAS_SIZE;
      const y0 = mapping.vMin * ATLAS_SIZE;
      const y1 = mapping.vMax * ATLAS_SIZE;

      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      const uvW = x1 - x0;
      const uvH = y1 - y0;

      const isQuarterTurn = Math.abs(Math.sin(mapping.rotationRad)) > 0.5;
      const destW = isQuarterTurn ? uvH : uvW;
      const destH = isQuarterTurn ? uvW : uvH;

      ctx.translate(cx, cy);
      ctx.rotate(mapping.rotationRad);
      ctx.drawImage(overlayImg, -destW / 2, -destH / 2, destW, destH);
    }

    ctx.restore();
  }

  public async composite(
    canopyBaseColor: string,
    panels: Record<CanopyPanelId, PanelDesignState>,
    uvLayout: Record<CanopyPanelId, UVPanelMapping>
  ): Promise<void> {
    const gen = ++this.renderGeneration;

    // Preload all panel overlay images concurrently
    const entries = await Promise.all(
      CANOPY_TENT_PRODUCT.sections.map(async (section) => {
        const panel = panels[section.id];
        const img = panel?.overlayDataUrl ? await this.resolveImage(panel.overlayDataUrl) : null;
        return { sectionId: section.id, panel, img };
      })
    );

    // Abort stale renders if a newer update arrived while images were decoding
    if (gen !== this.renderGeneration) return;

    const { ctx } = this;
    ctx.clearRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);
    ctx.fillStyle = canopyBaseColor;
    ctx.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);

    for (const { sectionId, panel, img } of entries) {
      const mapping = uvLayout[sectionId];
      if (!mapping || !panel) continue;
      this.drawPanel(mapping, panel, canopyBaseColor, img);
    }

    this.texture.needsUpdate = true;
  }

  public dispose(): void {
    this.texture.dispose();
    this.imageCache.clear();
  }
}

/**
 * Generates a clean, flat 2D schematic composite of all 8 tent panels
 * suitable for embedding in the Configuration PDF.
 */
export async function renderFlat2DSummarySheet(
  canopyBaseColor: string,
  panels: Record<CanopyPanelId, PanelDesignState>
): Promise<string> {
  const width = 1600;
  const height = 960;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, width, height);

  // 4 columns (Front, Right, Back, Left), 2 rows (Roof Peak, Valance)
  const sides: { id: 'front' | 'right' | 'back' | 'left'; title: string }[] = [
    { id: 'front', title: 'FRONT (+Z)' },
    { id: 'right', title: 'RIGHT (+X)' },
    { id: 'back', title: 'BACK (-Z)' },
    { id: 'left', title: 'LEFT (-X)' },
  ];

  const colW = 365;
  const startX = 38;
  const gap = 22;

  for (let i = 0; i < sides.length; i++) {
    const side = sides[i];
    const x = startX + i * (colW + gap);

    // Header
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 20px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(side.title, x + colW / 2, 42);

    // Roof card
    const roofId = `${side.id}_roof` as CanopyPanelId;
    const roofPanel = panels[roofId];
    const roofY = 68;
    const roofH = 265;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + colW / 2, roofY + 12);
    ctx.lineTo(x + colW - 8, roofY + roofH);
    ctx.lineTo(x + 8, roofY + roofH);
    ctx.closePath();
    ctx.fillStyle = roofPanel.backgroundColor ?? canopyBaseColor;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#94A3B8';
    ctx.stroke();
    ctx.clip();

    if (roofPanel.overlayDataUrl) {
      try {
        const img = await loadImage(roofPanel.overlayDataUrl);
        ctx.drawImage(img, x + 8, roofY + 12, colW - 16, roofH - 12);
      } catch {
        // Ignore invalid image
      }
    }
    ctx.restore();

    ctx.fillStyle = '#475569';
    ctx.font = '600 14px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Roof Peak', x + colW / 2, roofY + roofH + 22);

    // Valance card
    const valId = `${side.id}_valance` as CanopyPanelId;
    const valPanel = panels[valId];
    const valY = 385;
    const valH = 74;

    ctx.save();
    ctx.fillStyle = valPanel.backgroundColor ?? canopyBaseColor;
    ctx.fillRect(x + 8, valY, colW - 16, valH);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#94A3B8';
    ctx.strokeRect(x + 8, valY, colW - 16, valH);

    if (valPanel.overlayDataUrl) {
      try {
        const img = await loadImage(valPanel.overlayDataUrl);
        ctx.drawImage(img, x + 8, valY, colW - 16, valH);
      } catch {
        // Ignore invalid image
      }
    }
    ctx.restore();

    ctx.fillStyle = '#475569';
    ctx.font = '600 14px Inter, sans-serif';
    ctx.fillText('Valance Skirt', x + colW / 2, valY + valH + 22);

    // Panel element badge summary
    const totalObjs =
      roofPanel.textElements.length +
      roofPanel.imageElements.length +
      valPanel.textElements.length +
      valPanel.imageElements.length;
    ctx.fillStyle = totalObjs > 0 ? '#1D4ED8' : '#94A3B8';
    ctx.font = '500 13px Inter, sans-serif';
    ctx.fillText(
      totalObjs > 0 ? `${totalObjs} custom element(s)` : 'Base color only',
      x + colW / 2,
      valY + valH + 46
    );
  }

  // Bottom 2D cross net preview (visualizing the UV wrap)
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 18px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('PANEL CUSTOMIZATION LEGEND', 40, 560);

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.fillRect(40, 580, width - 80, 340);
  ctx.strokeRect(40, 580, width - 80, 340);

  let rowY = 618;
  ctx.font = '600 15px Inter, sans-serif';
  for (const section of CANOPY_TENT_PRODUCT.sections) {
    const p = panels[section.id];
    const texts = p.textElements.map((t) => `"${t.text}"`).join(', ');
    const imgs = p.imageElements.map((img) => img.fileName).join(', ');
    const bgLabel = p.backgroundColor ? `Custom BG (${p.backgroundColor})` : `Base (${canopyBaseColor})`;

    ctx.fillStyle = '#0F172A';
    ctx.textAlign = 'left';
    ctx.fillText(section.label, 64, rowY);

    ctx.fillStyle = '#475569';
    ctx.font = '400 14px Inter, sans-serif';
    ctx.fillText(bgLabel, 260, rowY);
    ctx.fillText(texts ? `Text: ${texts}` : 'Text: —', 490, rowY);
    ctx.fillText(imgs ? `Logo: ${imgs}` : 'Logo: —', 1030, rowY);

    ctx.font = '600 15px Inter, sans-serif';
    rowY += 38;
  }

  return canvas.toDataURL('image/png');
}
