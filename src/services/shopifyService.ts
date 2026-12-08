import { CANOPY_TENT_PRODUCT } from '../config/canopyProduct';
import {
  ShopifyAddToCartRequest,
  ShopifyCartItem,
  ShopifyCartState,
  ShopifyLineItemProperties,
} from '../types/shopify';
import { ApiRequestOptions, executeMockApiCall } from './apiClient';

/**
 * Contract for Shopify Cart integration.
 * Swap `MockShopifyService` for a Storefront GraphQL or Shopify Theme Ajax (`/cart/add.js`) client.
 */
export interface IShopifyService {
  getCart(options?: ApiRequestOptions): Promise<ShopifyCartState>;
  addToCart(request: ShopifyAddToCartRequest, options?: ApiRequestOptions): Promise<ShopifyCartState>;
  updateQuantity(
    lineItemId: string,
    quantity: number,
    options?: ApiRequestOptions
  ): Promise<ShopifyCartState>;
  removeItem(lineItemId: string, options?: ApiRequestOptions): Promise<ShopifyCartState>;
  clearCart(options?: ApiRequestOptions): Promise<ShopifyCartState>;
}

const STORAGE_KEY = 'mvp_mock_shopify_cart_v1';

function createEmptyCart(): ShopifyCartState {
  return {
    cartId: `mock-gid://shopify/Cart/${Math.random().toString(36).slice(2, 10)}`,
    isMockShopify: true,
    currency: 'USD',
    itemCount: 0,
    subtotal: 0,
    items: [],
    checkoutUrl: '#mock-shopify-sandbox-checkout',
    updatedAt: new Date().toISOString(),
  };
}

function recalculateCart(cart: ShopifyCartState): ShopifyCartState {
  const itemCount = cart.items.reduce((acc, item) => acc + item.quantity, 0);
  const subtotal = cart.items.reduce((acc, item) => acc + item.lineTotal, 0);
  return {
    ...cart,
    itemCount,
    subtotal,
    updatedAt: new Date().toISOString(),
  };
}

function buildLineItemProperties(req: ShopifyAddToCartRequest): ShopifyLineItemProperties {
  const { configuration, pricing } = req;

  const activePanels = Object.values(configuration.panels).filter((p) => p.hasCustomization);
  const panelLabels = activePanels.map((p) => {
    const def = CANOPY_TENT_PRODUCT.sections.find((s) => s.id === p.panelId);
    return def ? def.shortLabel : p.panelId;
  });

  const allTexts = activePanels.flatMap((p) =>
    p.textElements.map((t) => `${p.panelId}: "${t.text}" (${t.fill})`)
  );
  const allLogos = activePanels.flatMap((p) =>
    p.imageElements.map((img) => `${p.panelId}: ${img.fileName}`)
  );

  // Strip heavy base64 preview images before embedding structured config JSON in line item properties
  const compactPanels = Object.fromEntries(
    Object.entries(configuration.panels).map(([k, panel]) => [
      k,
      {
        panelId: panel.panelId,
        backgroundColor: panel.backgroundColor,
        textElements: panel.textElements,
        imageElements: panel.imageElements,
        hasCustomization: panel.hasCustomization,
      },
    ])
  );

  return {
    _config_id: configuration.configId,
    _config_version: configuration.version,
    _tent_size: configuration.sizeId,
    _canopy_color: configuration.canopyBaseColor,
    _frame_finish: configuration.frameFinishId,
    _frame_grade: configuration.frameGradeId,
    _customized_panels: panelLabels.length > 0 ? panelLabels.join(', ') : 'Solid Base Color Only',
    _custom_texts_summary: allTexts.length > 0 ? allTexts.join(' | ') : 'None',
    _uploaded_logos_summary: allLogos.length > 0 ? allLogos.join(' | ') : 'None',
    _addons:
      configuration.selectedAddonIds.length > 0
        ? configuration.selectedAddonIds.join(', ')
        : 'None',
    _pricing_breakdown_json: JSON.stringify({
      basePrice: pricing.basePrice,
      optionsTotal: pricing.optionsTotal,
      customizationTotal: pricing.customizationTotal,
      addonsTotal: pricing.addonsTotal,
      volumeDiscount: pricing.volumeDiscount,
      finalTotal: pricing.finalTotal,
    }),
    _config_json: JSON.stringify({
      configId: configuration.configId,
      productId: configuration.productId,
      sizeId: configuration.sizeId,
      canopyBaseColor: configuration.canopyBaseColor,
      innerLiningColor: configuration.innerLiningColor,
      frameFinishId: configuration.frameFinishId,
      frameGradeId: configuration.frameGradeId,
      selectedAddonIds: configuration.selectedAddonIds,
      panels: compactPanels,
    }),
  };
}

export class MockShopifyService implements IShopifyService {
  private loadCart(): ShopifyCartState {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createEmptyCart();
      const parsed = JSON.parse(raw) as ShopifyCartState;
      if (!Array.isArray(parsed.items)) return createEmptyCart();
      return parsed;
    } catch {
      return createEmptyCart();
    }
  }

  private saveCart(cart: ShopifyCartState): ShopifyCartState {
    const updated = recalculateCart(cart);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota issues in sandboxed iframes
    }
    return updated;
  }

  public async getCart(options?: ApiRequestOptions): Promise<ShopifyCartState> {
    return executeMockApiCall(() => this.loadCart(), 50, options);
  }

  public async addToCart(
    request: ShopifyAddToCartRequest,
    options?: ApiRequestOptions
  ): Promise<ShopifyCartState> {
    return executeMockApiCall(() => {
      const cart = this.loadCart();
      const properties = buildLineItemProperties(request);
      const newItem: ShopifyCartItem = {
        lineItemId: `li_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        variantId: request.variantId,
        sku: request.sku,
        productTitle: request.productTitle,
        variantTitle: request.variantTitle,
        quantity: request.quantity,
        unitPrice: request.unitPrice,
        lineTotal: request.unitPrice * request.quantity,
        thumbnailDataUrl: request.thumbnailDataUrl ?? null,
        properties,
        addedAt: new Date().toISOString(),
      };
      cart.items = [newItem, ...cart.items];
      return this.saveCart(cart);
    }, 180, options);
  }

  public async updateQuantity(
    lineItemId: string,
    quantity: number,
    options?: ApiRequestOptions
  ): Promise<ShopifyCartState> {
    return executeMockApiCall(() => {
      const cart = this.loadCart();
      if (quantity <= 0) {
        cart.items = cart.items.filter((i) => i.lineItemId !== lineItemId);
      } else {
        cart.items = cart.items.map((item) =>
          item.lineItemId === lineItemId
            ? { ...item, quantity, lineTotal: item.unitPrice * quantity }
            : item
        );
      }
      return this.saveCart(cart);
    }, 80, options);
  }

  public async removeItem(
    lineItemId: string,
    options?: ApiRequestOptions
  ): Promise<ShopifyCartState> {
    return executeMockApiCall(() => {
      const cart = this.loadCart();
      cart.items = cart.items.filter((i) => i.lineItemId !== lineItemId);
      return this.saveCart(cart);
    }, 80, options);
  }

  public async clearCart(options?: ApiRequestOptions): Promise<ShopifyCartState> {
    return executeMockApiCall(() => {
      return this.saveCart(createEmptyCart());
    }, 60, options);
  }
}

export const shopifyService: IShopifyService = new MockShopifyService();
