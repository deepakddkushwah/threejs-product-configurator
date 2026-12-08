import { jsPDF } from 'jspdf';
import { CANOPY_TENT_PRODUCT } from '../config/canopyProduct';
import { renderFlat2DSummarySheet } from '../three/TentTextureComposer';
import { ProductSizeVariant, TentConfiguration } from '../types/configurator';
import { PricingBreakdown } from '../types/pricing';
import { postToParentHost } from '../utils/iframeBridge';

export interface PdfGenerationInput {
  configuration: TentConfiguration;
  activeSize: ProductSizeVariant;
  pricing: PricingBreakdown;
  screenshot3DDataUrl: string | null;
}

/**
 * Generates a multi-page production-ready Configuration PDF using jsPDF.
 * Page 1: Order metadata, 3D preview render, product specs, and itemized mock pricing breakdown.
 * Page 2: 2D multi-panel flat design proof, per-panel text details, and uploaded logo manifest.
 */
export async function generateConfigurationPdf({
  configuration,
  activeSize,
  pricing,
  screenshot3DDataUrl,
}: PdfGenerationInput): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentW = pageW - margin * 2;

  // ---------- PAGE 1: PRODUCT SUMMARY, 3D PREVIEW & PRICING ----------
  // Brand Header Banner
  doc.setFillColor(15, 23, 42); // Slate-900
  doc.rect(0, 0, pageW, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('CUSTOM CANOPY TENT — PRODUCTION SPEC', margin, 12.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `Config ID: ${configuration.configId}   |   SKU: ${activeSize.sku}   |   Generated: ${new Date().toLocaleString()}`,
    margin,
    20.5
  );

  let y = 36;

  // 3D Preview Box
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('3D CONFIGURED PREVIEW', margin, y);
  y += 3;

  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, contentW, 82, 2, 2, 'FD');

  if (screenshot3DDataUrl) {
    try {
      const imgProps = doc.getImageProperties(screenshot3DDataUrl);
      const maxW = contentW - 8;
      const maxH = 76;
      const ratio = Math.min(maxW / imgProps.width, maxH / imgProps.height);
      const drawW = imgProps.width * ratio;
      const drawH = imgProps.height * ratio;
      const drawX = margin + (contentW - drawW) / 2;
      const drawY = y + (82 - drawH) / 2;
      doc.addImage(screenshot3DDataUrl, 'PNG', drawX, drawY, drawW, drawH);
    } catch {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text('3D snapshot unavailable in current browser context.', margin + 8, y + 40);
    }
  } else {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('3D preview not captured (switch to 3D or Split view before exporting).', margin + 8, y + 40);
  }

  y += 90;

  // Product Configuration Details Grid
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('SPECIFICATION & HARDWARE SELECTIONS', margin, y);
  y += 4;

  const frameFinish = CANOPY_TENT_PRODUCT.frameFinishes.find(
    (f) => f.id === configuration.frameFinishId
  );
  const frameGrade = CANOPY_TENT_PRODUCT.frameGrades.find(
    (g) => g.id === configuration.frameGradeId
  );
  const addonsLabels = configuration.selectedAddonIds
    .map((id) => CANOPY_TENT_PRODUCT.addons.find((a) => a.id === id)?.name ?? id)
    .join(', ');

  const specRows: [string, string][] = [
    ['Product Name', CANOPY_TENT_PRODUCT.name],
    ['Selected Size', `${activeSize.name} (${activeSize.dimensionsLabel})`],
    ['Shopify Variant ID', activeSize.shopifyVariantId],
    ['Canopy Base Color', configuration.canopyBaseColor.toUpperCase()],
    ['Inner Lining Color', configuration.innerLiningColor.toUpperCase()],
    ['Frame Grade', frameGrade?.name ?? configuration.frameGradeId],
    ['Frame Finish', frameFinish?.name ?? configuration.frameFinishId],
    ['Selected Add-ons', addonsLabels || 'None'],
  ];

  doc.setFontSize(9);
  for (let i = 0; i < specRows.length; i++) {
    const [k, v] = specRows[i];
    if (i % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentW, 6.5, 'F');
    }
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(51, 65, 85);
    doc.text(k, margin + 3, y + 4.4);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(v.slice(0, 72), margin + 52, y + 4.4);
    y += 6.5;
  }

  if (configuration.notes.trim()) {
    y += 3;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('Customer Production Notes:', margin, y);
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    const noteLines = doc.splitTextToSize(configuration.notes.trim(), contentW);
    doc.text(noteLines, margin, y);
    y += noteLines.length * 4.2;
  }

  y += 6;

  // Pricing Breakdown Table
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('PRICE BREAKDOWN (MOCK / DEMO PRICING)', margin, y);
  y += 4;

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentW, 7, 'F');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('ITEM / DESCRIPTION', margin + 3, y + 4.8);
  doc.text('QTY', margin + 125, y + 4.8);
  doc.text('AMOUNT (USD)', pageW - margin - 3, y + 4.8, { align: 'right' });
  y += 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  for (const item of pricing.lineItems) {
    if (y > 265) {
      doc.addPage();
      y = 18;
    }
    doc.setTextColor(15, 23, 42);
    doc.text(item.label.slice(0, 62), margin + 3, y + 4.8);
    doc.setTextColor(71, 85, 105);
    doc.text(String(item.quantity), margin + 125, y + 4.8);
    doc.setTextColor(15, 23, 42);
    doc.text(`$${item.totalPrice.toFixed(2)}`, pageW - margin - 3, y + 4.8, { align: 'right' });
    doc.setDrawColor(241, 245, 249);
    doc.line(margin, y + 6.5, pageW - margin, y + 6.5);
    y += 6.5;
  }

  if (pricing.volumeDiscount > 0) {
    doc.setTextColor(5, 150, 105);
    doc.text('Multi-Panel Wrap Discount (10% off print fees)', margin + 3, y + 4.8);
    doc.text(`-$${pricing.volumeDiscount.toFixed(2)}`, pageW - margin - 3, y + 4.8, {
      align: 'right',
    });
    y += 6.5;
  }

  y += 2;
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(margin, y, contentW, 9.5, 1.5, 1.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('ESTIMATED TOTAL (MOCK DEMO PRICING)', margin + 4, y + 6.3);
  doc.text(`$${pricing.finalTotal.toFixed(2)} USD`, pageW - margin - 4, y + 6.3, {
    align: 'right',
  });

  // ---------- PAGE 2: 2D DESIGN PREVIEW & PANEL MANIFEST ----------
  doc.addPage();
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageW, 20, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('2D ARTWORK PROOF & PANEL CUSTOMIZATION MANIFEST', margin, 13);

  const flat2DDataUrl = await renderFlat2DSummarySheet(
    configuration.canopyBaseColor,
    configuration.panels
  );

  let p2y = 28;
  if (flat2DDataUrl) {
    const props = doc.getImageProperties(flat2DDataUrl);
    const drawW = contentW;
    const drawH = (props.height / props.width) * drawW;
    doc.addImage(flat2DDataUrl, 'PNG', margin, p2y, drawW, drawH);
    p2y += drawH + 8;
  }

  // Detailed Text & Logo Manifest
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('DETAILED ELEMENT INVENTORY (FOR SHOPIFY ORDER ATTACHMENT)', margin, p2y);
  p2y += 5;

  doc.setFontSize(8.5);
  for (const section of CANOPY_TENT_PRODUCT.sections) {
    const panel = configuration.panels[section.id];
    if (p2y > 272) {
      doc.addPage();
      p2y = 18;
    }

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 58, 138);
    const bgNote = panel.backgroundColor
      ? `Panel Color: ${panel.backgroundColor}`
      : `Inherits Base (${configuration.canopyBaseColor})`;
    doc.text(`${section.label} — ${bgNote}`, margin, p2y);
    p2y += 4.2;

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);

    if (panel.textElements.length === 0 && panel.imageElements.length === 0) {
      doc.text('• No custom text or logo overlays on this panel.', margin + 4, p2y);
      p2y += 4.5;
    } else {
      for (const t of panel.textElements) {
        doc.text(
          `• Text: "${t.text}" | Font: ${t.fontFamily} (${t.fontSize}px) | Color: ${t.fill}`,
          margin + 4,
          p2y
        );
        p2y += 4.2;
      }
      for (const img of panel.imageElements) {
        doc.text(
          `• Logo/Image: ${img.fileName} (${img.width}×${img.height}px)${
            img.tintColor ? ` | Tint: ${img.tintColor}` : ''
          }`,
          margin + 4,
          p2y
        );
        p2y += 4.2;
      }
    }
    p2y += 2;
  }

  doc.save(`Canopy-Tent-Config-${configuration.sizeId}-${configuration.configId}.pdf`);

  postToParentHost({
    type: 'MVP_PDF_GENERATED',
    payload: { configId: configuration.configId },
  });
}
