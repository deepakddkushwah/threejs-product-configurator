import { AddonOption, FrameFinishOption, FrameGradeOption, TentSizeId } from '../types/configurator';
import { PricingBreakdown, PricingLineItem, PricingRequest } from '../types/pricing';
import { ApiRequestOptions, executeMockApiCall } from './apiClient';

/**
 * Contract for any Pricing API implementation (Mock or Real REST Backend).
 */
export interface IPricingService {
  calculatePrice(request: PricingRequest, options?: ApiRequestOptions): Promise<PricingBreakdown>;
  getUnitAddonPrice(addonId: AddonOption['id']): number;
  getFrameGradeUpgradePrice(gradeId: FrameGradeOption['id']): number;
}

/**
 * Mock Pricing Catalog — isolated in the service layer (never in UI components).
 * Mirrors a typical REST `/api/v1/pricing/calculate` response.
 */
const BASE_PRICE_BY_SIZE: Record<TentSizeId, { label: string; price: number }> = {
  '5x5': { label: "5' × 5' Commercial Canopy Frame & Top", price: 449 },
  '6.5x6.5': { label: "6.5' × 6.5' Pop-Up Canopy Frame & Top", price: 549 },
  '8x8': { label: "8' × 8' Full Event Canopy Frame & Top", price: 699 },
};

const FRAME_GRADE_UPGRADE: Record<FrameGradeOption['id'], { label: string; price: number }> = {
  'standard-40mm': { label: '40mm Hex Aluminum Frame', price: 0 },
  'pro-50mm': { label: '50mm Heavy-Duty Pro Frame Upgrade', price: 145 },
};

const FRAME_FINISH_PRICE: Record<FrameFinishOption['id'], { label: string; price: number }> = {
  'black-steel': { label: 'Matte Black Powder-Coat Finish', price: 0 },
  'white-steel': { label: 'Gloss White Powder-Coat Finish', price: 25 },
  'brushed-aluminum': { label: 'Brushed Silver Aluminum Finish', price: 35 },
};

const ADDON_PRICING: Record<AddonOption['id'], { label: string; price: number }> = {
  'roller-bag': { label: 'Wheeled Heavy-Duty Carry Bag', price: 65 },
  'weight-bags': { label: '4-Pack Sandbag Weight Kit', price: 55 },
  'rush-production': { label: '24-Hour Rush Production', price: 120 },
};

const PRINT_RATE_PER_PANEL_BY_SIZE: Record<TentSizeId, number> = {
  '5x5': 35,
  '6.5x6.5': 45,
  '8x8': 55,
};

const LOGO_ASSET_FEE = 18;
const TEXT_GRAPHIC_FEE = 10;
const CUSTOM_PANEL_BG_FEE = 12;

export class MockPricingService implements IPricingService {
  public getUnitAddonPrice(addonId: AddonOption['id']): number {
    return ADDON_PRICING[addonId]?.price ?? 0;
  }

  public getFrameGradeUpgradePrice(gradeId: FrameGradeOption['id']): number {
    return FRAME_GRADE_UPGRADE[gradeId]?.price ?? 0;
  }

  public async calculatePrice(
    request: PricingRequest,
    options?: ApiRequestOptions
  ): Promise<PricingBreakdown> {
    return executeMockApiCall(
      () => this.computeBreakdownSync(request),
      80,
      options
    );
  }

  private computeBreakdownSync(request: PricingRequest): PricingBreakdown {
    const lineItems: PricingLineItem[] = [];

    // 1. Base Size Price
    const sizeInfo = BASE_PRICE_BY_SIZE[request.sizeId];
    const basePrice = sizeInfo.price;
    lineItems.push({
      code: `BASE_${request.sizeId.toUpperCase()}`,
      label: sizeInfo.label,
      category: 'base',
      unitPrice: basePrice,
      quantity: 1,
      totalPrice: basePrice,
    });

    // 2. Hardware / Frame Options
    let optionsTotal = 0;
    const gradeInfo = FRAME_GRADE_UPGRADE[request.frameGradeId];
    if (gradeInfo.price > 0) {
      optionsTotal += gradeInfo.price;
      lineItems.push({
        code: `GRADE_${request.frameGradeId.toUpperCase()}`,
        label: gradeInfo.label,
        category: 'option',
        unitPrice: gradeInfo.price,
        quantity: 1,
        totalPrice: gradeInfo.price,
      });
    }

    const finishInfo = FRAME_FINISH_PRICE[request.frameFinishId];
    if (finishInfo.price > 0) {
      optionsTotal += finishInfo.price;
      lineItems.push({
        code: `FINISH_${request.frameFinishId.toUpperCase()}`,
        label: finishInfo.label,
        category: 'option',
        unitPrice: finishInfo.price,
        quantity: 1,
        totalPrice: finishInfo.price,
      });
    }

    // 3. Customization Charges (per panel + elements)
    let customizationTotal = 0;
    let customizedPanelCount = 0;
    let totalElementsCount = 0;
    let customBgCount = 0;
    let totalLogos = 0;
    let totalTexts = 0;

    for (const panel of request.customizedPanels) {
      const hasArtwork = panel.textCount > 0 || panel.imageCount > 0 || panel.hasCustomBackground;
      if (hasArtwork) {
        customizedPanelCount += 1;
      }
      if (panel.hasCustomBackground) {
        customBgCount += 1;
      }
      totalLogos += panel.imageCount;
      totalTexts += panel.textCount;
      totalElementsCount += panel.textCount + panel.imageCount;
    }

    if (customizedPanelCount > 0) {
      const panelRate = PRINT_RATE_PER_PANEL_BY_SIZE[request.sizeId];
      const panelSubtotal = customizedPanelCount * panelRate;
      customizationTotal += panelSubtotal;
      lineItems.push({
        code: 'DYE_SUB_PANELS',
        label: `Custom Dye-Sublimated Panels (${customizedPanelCount} panel${customizedPanelCount > 1 ? 's' : ''})`,
        category: 'customization',
        unitPrice: panelRate,
        quantity: customizedPanelCount,
        totalPrice: panelSubtotal,
        detail: `$${panelRate}/panel for ${request.sizeId} footprint`,
      });
    }

    if (totalLogos > 0) {
      const logoTotal = totalLogos * LOGO_ASSET_FEE;
      customizationTotal += logoTotal;
      lineItems.push({
        code: 'ARTWORK_LOGO_SETUP',
        label: `Logo / Image Print Placement (${totalLogos})`,
        category: 'customization',
        unitPrice: LOGO_ASSET_FEE,
        quantity: totalLogos,
        totalPrice: logoTotal,
      });
    }

    if (totalTexts > 0) {
      const textTotal = totalTexts * TEXT_GRAPHIC_FEE;
      customizationTotal += textTotal;
      lineItems.push({
        code: 'CUSTOM_TYPOGRAPHY',
        label: `Custom Typography Layers (${totalTexts})`,
        category: 'customization',
        unitPrice: TEXT_GRAPHIC_FEE,
        quantity: totalTexts,
        totalPrice: textTotal,
      });
    }

    if (customBgCount > 0) {
      const bgTotal = customBgCount * CUSTOM_PANEL_BG_FEE;
      customizationTotal += bgTotal;
      lineItems.push({
        code: 'PANEL_COLOR_SPLIT',
        label: `Split-Color Panel Dye (${customBgCount})`,
        category: 'customization',
        unitPrice: CUSTOM_PANEL_BG_FEE,
        quantity: customBgCount,
        totalPrice: bgTotal,
      });
    }

    // 4. Add-ons
    let addonsTotal = 0;
    for (const addonId of request.selectedAddonIds) {
      const addon = ADDON_PRICING[addonId];
      if (!addon) continue;
      addonsTotal += addon.price;
      lineItems.push({
        code: `ADDON_${addonId.toUpperCase()}`,
        label: addon.label,
        category: 'addon',
        unitPrice: addon.price,
        quantity: 1,
        totalPrice: addon.price,
      });
    }

    const subtotal = basePrice + optionsTotal + customizationTotal + addonsTotal;

    // Multi-panel full-wrap discount (10% off customization when 4+ panels are customized)
    const volumeDiscount =
      customizedPanelCount >= 4 ? Math.round(customizationTotal * 0.1) : 0;

    const finalTotal = Math.max(0, subtotal - volumeDiscount);

    return {
      currency: 'USD',
      isMockPricing: true,
      basePrice,
      optionsTotal,
      customizationTotal,
      addonsTotal,
      subtotal,
      volumeDiscount,
      finalTotal,
      customizedPanelCount,
      totalElementsCount,
      lineItems,
      calculatedAt: new Date().toISOString(),
      pricingTierLabel:
        customizedPanelCount >= 4
          ? 'Full-Wrap Promo (10% off print fees)'
          : 'Standard Custom Tier',
    };
  }
}

export const pricingService: IPricingService = new MockPricingService();
