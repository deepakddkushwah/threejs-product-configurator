import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { CANOPY_TENT_PRODUCT } from '../config/canopyProduct';
import { pricingService } from '../services/pricingService';
import { shopifyService } from '../services/shopifyService';
import {
  AddonOption,
  CanopyPanelId,
  FrameFinishOption,
  FrameGradeOption,
  PanelDesignState,
  ProductSectionDefinition,
  ProductSizeVariant,
  TentConfiguration,
  TentSizeId,
} from '../types/configurator';
import { PricingBreakdown } from '../types/pricing';
import { ShopifyCartState } from '../types/shopify';
import { parseEmbedSettings, postToParentHost } from '../utils/iframeBridge';
import {
  ConfiguratorAction,
  createEmptyPanelDesign,
  createInitialConfiguration,
  createStarterTemplateConfig,
} from './configHelpers';

export type WorkspaceViewMode = 'split' | '3d' | '2d';

function configReducer(state: TentConfiguration, action: ConfiguratorAction): TentConfiguration {
  const now = new Date().toISOString();
  switch (action.type) {
    case 'SET_SIZE':
      return { ...state, sizeId: action.sizeId, updatedAt: now };

    case 'SET_CANOPY_COLOR':
      return { ...state, canopyBaseColor: action.color, updatedAt: now };

    case 'SET_INNER_LINING_COLOR':
      return { ...state, innerLiningColor: action.color, updatedAt: now };

    case 'SET_FRAME_FINISH':
      return { ...state, frameFinishId: action.finishId, updatedAt: now };

    case 'SET_FRAME_GRADE':
      return { ...state, frameGradeId: action.gradeId, updatedAt: now };

    case 'TOGGLE_ADDON': {
      const exists = state.selectedAddonIds.includes(action.addonId);
      const selectedAddonIds = exists
        ? state.selectedAddonIds.filter((id) => id !== action.addonId)
        : [...state.selectedAddonIds, action.addonId];
      return { ...state, selectedAddonIds, updatedAt: now };
    }

    case 'SET_NOTES':
      return { ...state, notes: action.notes, updatedAt: now };

    case 'UPDATE_PANEL': {
      return {
        ...state,
        panels: {
          ...state.panels,
          [action.panel.panelId]: action.panel,
        },
        updatedAt: now,
      };
    }

    case 'SET_PANEL_BG_COLOR': {
      const prev = state.panels[action.panelId];
      const hasArtwork =
        prev.textElements.length > 0 ||
        prev.imageElements.length > 0 ||
        action.color !== null;
      return {
        ...state,
        panels: {
          ...state.panels,
          [action.panelId]: {
            ...prev,
            backgroundColor: action.color,
            hasCustomization: hasArtwork,
            updatedAt: now,
          },
        },
        updatedAt: now,
      };
    }

    case 'CLEAR_PANEL': {
      return {
        ...state,
        panels: {
          ...state.panels,
          [action.panelId]: createEmptyPanelDesign(action.panelId),
        },
        updatedAt: now,
      };
    }

    case 'COPY_PANEL_DESIGN': {
      const source = state.panels[action.sourcePanelId];
      const nextPanels = { ...state.panels };
      for (const targetId of action.targetPanelIds) {
        if (targetId === action.sourcePanelId) continue;
        nextPanels[targetId] = {
          ...source,
          panelId: targetId,
          textElements: source.textElements.map((t) => ({ ...t })),
          imageElements: source.imageElements.map((i) => ({ ...i })),
          fabricJson: source.fabricJson
            ? (JSON.parse(JSON.stringify(source.fabricJson)) as Record<string, unknown>)
            : null,
          updatedAt: now,
        };
      }
      return {
        ...state,
        panels: nextPanels,
        updatedAt: now,
      };
    }

    case 'LOAD_CONFIGURATION':
      return {
        ...action.config,
        updatedAt: now,
      };

    case 'RESET_ALL':
      return createInitialConfiguration(state.sizeId);

    default:
      return state;
  }
}

interface ConfiguratorContextValue {
  product: typeof CANOPY_TENT_PRODUCT;
  configuration: TentConfiguration;
  activeSize: ProductSizeVariant;
  activePanelId: CanopyPanelId;
  activeSection: ProductSectionDefinition;
  viewMode: WorkspaceViewMode;
  pricing: PricingBreakdown | null;
  isPricingLoading: boolean;
  pricingError: string | null;
  cart: ShopifyCartState | null;
  isAddingToCart: boolean;
  isCartOpen: boolean;
  cameraFocusTick: number;
  setActivePanelId: (panelId: CanopyPanelId, focusCamera?: boolean) => void;
  setViewMode: (mode: WorkspaceViewMode) => void;
  setSize: (sizeId: TentSizeId) => void;
  setCanopyBaseColor: (color: string) => void;
  setInnerLiningColor: (color: string) => void;
  setFrameFinish: (finishId: FrameFinishOption['id']) => void;
  setFrameGrade: (gradeId: FrameGradeOption['id']) => void;
  toggleAddon: (addonId: AddonOption['id']) => void;
  setNotes: (notes: string) => void;
  updatePanelDesign: (panel: PanelDesignState) => void;
  setPanelBackgroundColor: (panelId: CanopyPanelId, color: string | null) => void;
  clearPanel: (panelId: CanopyPanelId) => void;
  copyPanelToMatchingKind: (sourcePanelId: CanopyPanelId) => void;
  applyStarterTemplate: () => void;
  loadConfiguration: (config: TentConfiguration) => void;
  resetAll: () => void;
  setCartOpen: (open: boolean) => void;
  addToShopifyCart: (quantity?: number) => Promise<void>;
  updateCartQuantity: (lineItemId: string, quantity: number) => Promise<void>;
  removeCartItem: (lineItemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  registerScreenshotCapture: (fn: (() => string | null) | null) => void;
  capture3DScreenshot: () => string | null;
  focusCameraOnActivePanel: () => void;
}

const ConfiguratorContext = createContext<ConfiguratorContextValue | null>(null);

export const ConfiguratorProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialEmbed = useMemo(() => parseEmbedSettings(), []);

  const [configuration, dispatch] = useReducer(
    configReducer,
    initialEmbed.initialSize,
    (size) => createStarterTemplateConfig(size)
  );

  const [activePanelId, setActivePanelState] = useState<CanopyPanelId>('front_roof');
  const [viewMode, setViewMode] = useState<WorkspaceViewMode>('split');
  const [cameraFocusTick, setCameraFocusTick] = useState<number>(0);

  const [pricing, setPricing] = useState<PricingBreakdown | null>(null);
  const [isPricingLoading, setIsPricingLoading] = useState<boolean>(true);
  const [pricingError, setPricingError] = useState<string | null>(null);

  const [cart, setCart] = useState<ShopifyCartState | null>(null);
  const [isAddingToCart, setIsAddingToCart] = useState<boolean>(false);
  const [isCartOpen, setCartOpen] = useState<boolean>(false);

  const screenshotCaptureRef = useRef<(() => string | null) | null>(null);

  const activeSize = useMemo(
    () =>
      CANOPY_TENT_PRODUCT.sizes.find((s) => s.id === configuration.sizeId) ??
      CANOPY_TENT_PRODUCT.sizes[0],
    [configuration.sizeId]
  );

  const activeSection = useMemo(
    () =>
      CANOPY_TENT_PRODUCT.sections.find((s) => s.id === activePanelId) ??
      CANOPY_TENT_PRODUCT.sections[0],
    [activePanelId]
  );

  // Notify parent host if embedded in iframe on mount
  useEffect(() => {
    postToParentHost({
      type: 'MVP_CONFIGURATOR_READY',
      payload: { configId: configuration.configId, sizeId: configuration.sizeId },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load initial mock Shopify cart
  useEffect(() => {
    const controller = new AbortController();
    shopifyService
      .getCart({ signal: controller.signal })
      .then((c) => setCart(c))
      .catch(() => {
        // Ignore abort on unmount
      });
    return () => controller.abort();
  }, []);

  // Recalculate pricing via Pricing Service whenever pricing-relevant config changes
  const pricingSignature = useMemo(() => {
    const panelMetrics = Object.values(configuration.panels).map((p) => ({
      panelId: p.panelId,
      textCount: p.textElements.length,
      imageCount: p.imageElements.length,
      hasCustomBackground: p.backgroundColor !== null,
    }));
    return JSON.stringify({
      sizeId: configuration.sizeId,
      frameFinishId: configuration.frameFinishId,
      frameGradeId: configuration.frameGradeId,
      selectedAddonIds: configuration.selectedAddonIds,
      panelMetrics,
    });
  }, [
    configuration.sizeId,
    configuration.frameFinishId,
    configuration.frameGradeId,
    configuration.selectedAddonIds,
    configuration.panels,
  ]);

  useEffect(() => {
    const controller = new AbortController();
    setIsPricingLoading(true);
    setPricingError(null);

    const customizedPanels = Object.values(configuration.panels).map((p) => ({
      panelId: p.panelId,
      textCount: p.textElements.length,
      imageCount: p.imageElements.length,
      hasCustomBackground: p.backgroundColor !== null,
    }));

    pricingService
      .calculatePrice(
        {
          productId: configuration.productId,
          sizeId: configuration.sizeId,
          frameFinishId: configuration.frameFinishId,
          frameGradeId: configuration.frameGradeId,
          selectedAddonIds: configuration.selectedAddonIds,
          customizedPanels,
        },
        { signal: controller.signal }
      )
      .then((result) => {
        setPricing(result);
        setIsPricingLoading(false);
        postToParentHost({
          type: 'MVP_CONFIG_CHANGED',
          payload: {
            configId: configuration.configId,
            sizeId: configuration.sizeId,
            finalPrice: result.finalTotal,
          },
        });
      })
      .catch((err) => {
        if (err?.code === 'ABORTED') return;
        setPricingError(err instanceof Error ? err.message : 'Failed to calculate pricing');
        setIsPricingLoading(false);
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pricingSignature]);

  const setActivePanelId = useCallback((panelId: CanopyPanelId, focusCamera = false) => {
    setActivePanelState(panelId);
    if (focusCamera) {
      setCameraFocusTick((t) => t + 1);
    }
  }, []);

  const focusCameraOnActivePanel = useCallback(() => {
    setCameraFocusTick((t) => t + 1);
  }, []);

  const setSize = useCallback((sizeId: TentSizeId) => {
    dispatch({ type: 'SET_SIZE', sizeId });
  }, []);

  const setCanopyBaseColor = useCallback((color: string) => {
    dispatch({ type: 'SET_CANOPY_COLOR', color });
  }, []);

  const setInnerLiningColor = useCallback((color: string) => {
    dispatch({ type: 'SET_INNER_LINING_COLOR', color });
  }, []);

  const setFrameFinish = useCallback((finishId: FrameFinishOption['id']) => {
    dispatch({ type: 'SET_FRAME_FINISH', finishId });
  }, []);

  const setFrameGrade = useCallback((gradeId: FrameGradeOption['id']) => {
    dispatch({ type: 'SET_FRAME_GRADE', gradeId });
  }, []);

  const toggleAddon = useCallback((addonId: AddonOption['id']) => {
    dispatch({ type: 'TOGGLE_ADDON', addonId });
  }, []);

  const setNotes = useCallback((notes: string) => {
    dispatch({ type: 'SET_NOTES', notes });
  }, []);

  const updatePanelDesign = useCallback((panel: PanelDesignState) => {
    dispatch({ type: 'UPDATE_PANEL', panel });
  }, []);

  const setPanelBackgroundColor = useCallback(
    (panelId: CanopyPanelId, color: string | null) => {
      dispatch({ type: 'SET_PANEL_BG_COLOR', panelId, color });
    },
    []
  );

  const clearPanel = useCallback((panelId: CanopyPanelId) => {
    dispatch({ type: 'CLEAR_PANEL', panelId });
  }, []);

  const copyPanelToMatchingKind = useCallback((sourcePanelId: CanopyPanelId) => {
    const sourceDef = CANOPY_TENT_PRODUCT.sections.find((s) => s.id === sourcePanelId);
    if (!sourceDef) return;
    const targets = CANOPY_TENT_PRODUCT.sections
      .filter((s) => s.kind === sourceDef.kind && s.id !== sourcePanelId)
      .map((s) => s.id);
    dispatch({ type: 'COPY_PANEL_DESIGN', sourcePanelId, targetPanelIds: targets });
  }, []);

  const applyStarterTemplate = useCallback(() => {
    dispatch({
      type: 'LOAD_CONFIGURATION',
      config: createStarterTemplateConfig(configuration.sizeId),
    });
  }, [configuration.sizeId]);

  const loadConfiguration = useCallback((config: TentConfiguration) => {
    dispatch({ type: 'LOAD_CONFIGURATION', config });
  }, []);

  const resetAll = useCallback(() => {
    dispatch({ type: 'RESET_ALL' });
  }, []);

  const registerScreenshotCapture = useCallback((fn: (() => string | null) | null) => {
    screenshotCaptureRef.current = fn;
  }, []);

  const capture3DScreenshot = useCallback(() => {
    return screenshotCaptureRef.current ? screenshotCaptureRef.current() : null;
  }, []);

  const addToShopifyCart = useCallback(
    async (quantity = 1) => {
      if (!pricing) return;
      setIsAddingToCart(true);
      try {
        const snapshot = capture3DScreenshot();
        const updatedCart = await shopifyService.addToCart({
          variantId: activeSize.shopifyVariantId,
          sku: activeSize.sku,
          productTitle: CANOPY_TENT_PRODUCT.name,
          variantTitle: activeSize.name,
          quantity,
          unitPrice: pricing.finalTotal,
          configuration,
          pricing,
          thumbnailDataUrl: snapshot,
        });
        setCart(updatedCart);
        setCartOpen(true);
        postToParentHost({
          type: 'MVP_ADDED_TO_CART',
          payload: {
            sku: activeSize.sku,
            variantId: activeSize.shopifyVariantId,
            price: pricing.finalTotal,
            configId: configuration.configId,
          },
        });
      } finally {
        setIsAddingToCart(false);
      }
    },
    [pricing, activeSize, configuration, capture3DScreenshot]
  );

  const updateCartQuantity = useCallback(async (lineItemId: string, quantity: number) => {
    const updated = await shopifyService.updateQuantity(lineItemId, quantity);
    setCart(updated);
  }, []);

  const removeCartItem = useCallback(async (lineItemId: string) => {
    const updated = await shopifyService.removeItem(lineItemId);
    setCart(updated);
  }, []);

  const clearCart = useCallback(async () => {
    const updated = await shopifyService.clearCart();
    setCart(updated);
  }, []);

  const value: ConfiguratorContextValue = {
    product: CANOPY_TENT_PRODUCT,
    configuration,
    activeSize,
    activePanelId,
    activeSection,
    viewMode,
    pricing,
    isPricingLoading,
    pricingError,
    cart,
    isAddingToCart,
    isCartOpen,
    cameraFocusTick,
    setActivePanelId,
    setViewMode,
    setSize,
    setCanopyBaseColor,
    setInnerLiningColor,
    setFrameFinish,
    setFrameGrade,
    toggleAddon,
    setNotes,
    updatePanelDesign,
    setPanelBackgroundColor,
    clearPanel,
    copyPanelToMatchingKind,
    applyStarterTemplate,
    loadConfiguration,
    resetAll,
    setCartOpen,
    addToShopifyCart,
    updateCartQuantity,
    removeCartItem,
    clearCart,
    registerScreenshotCapture,
    capture3DScreenshot,
    focusCameraOnActivePanel,
  };

  return <ConfiguratorContext.Provider value={value}>{children}</ConfiguratorContext.Provider>;
};

export function useConfigurator(): ConfiguratorContextValue {
  const ctx = useContext(ConfiguratorContext);
  if (!ctx) {
    throw new Error('useConfigurator must be used within a ConfiguratorProvider');
  }
  return ctx;
}
