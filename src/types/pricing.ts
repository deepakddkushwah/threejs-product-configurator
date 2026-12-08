import { AddonOption, CanopyPanelId, FrameFinishOption, FrameGradeOption, ProductId, TentSizeId } from './configurator';

export interface PricingRequest {
  productId: ProductId;
  sizeId: TentSizeId;
  frameFinishId: FrameFinishOption['id'];
  frameGradeId: FrameGradeOption['id'];
  selectedAddonIds: AddonOption['id'][];
  customizedPanels: {
    panelId: CanopyPanelId;
    textCount: number;
    imageCount: number;
    hasCustomBackground: boolean;
  }[];
}

export interface PricingLineItem {
  code: string;
  label: string;
  category: 'base' | 'option' | 'customization' | 'addon';
  unitPrice: number;
  quantity: number;
  totalPrice: number;
  detail?: string;
}

export interface PricingBreakdown {
  currency: 'USD';
  isMockPricing: true;
  basePrice: number;
  optionsTotal: number;
  customizationTotal: number;
  addonsTotal: number;
  subtotal: number;
  volumeDiscount: number;
  finalTotal: number;
  customizedPanelCount: number;
  totalElementsCount: number;
  lineItems: PricingLineItem[];
  calculatedAt: string;
  pricingTierLabel: string;
}
