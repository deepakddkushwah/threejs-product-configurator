import { TentConfiguration, TentSizeId } from './configurator';
import { PricingBreakdown } from './pricing';

/**
 * Mirrors Shopify Ajax Cart API (/cart/add.js) line-item properties structure
 * so the mock service can be swapped for a real Shopify Storefront/Ajax endpoint.
 */
export interface ShopifyLineItemProperties {
  _config_id: string;
  _config_version: string;
  _tent_size: TentSizeId;
  _canopy_color: string;
  _frame_finish: string;
  _frame_grade: string;
  _customized_panels: string;
  _custom_texts_summary: string;
  _uploaded_logos_summary: string;
  _addons: string;
  _pricing_breakdown_json: string;
  _config_json: string;
}

export interface ShopifyAddToCartRequest {
  variantId: string;
  sku: string;
  productTitle: string;
  variantTitle: string;
  quantity: number;
  unitPrice: number;
  configuration: TentConfiguration;
  pricing: PricingBreakdown;
  thumbnailDataUrl?: string | null;
}

export interface ShopifyCartItem {
  lineItemId: string;
  variantId: string;
  sku: string;
  productTitle: string;
  variantTitle: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  thumbnailDataUrl?: string | null;
  properties: ShopifyLineItemProperties;
  addedAt: string;
}

export interface ShopifyCartState {
  cartId: string;
  isMockShopify: true;
  currency: 'USD';
  itemCount: number;
  subtotal: number;
  items: ShopifyCartItem[];
  checkoutUrl: string;
  updatedAt: string;
}
