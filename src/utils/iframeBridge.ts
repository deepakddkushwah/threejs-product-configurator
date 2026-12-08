import { useEffect, useState } from 'react';
import { TentConfiguration, TentSizeId } from '../types/configurator';

export interface EmbedSettings {
  isEmbedded: boolean;
  hideHeader: boolean;
  initialSize: TentSizeId;
  parentOrigin: string;
}

export type OutboundIframeEvent =
  | { type: 'MVP_CONFIGURATOR_READY'; payload: { configId: string; sizeId: TentSizeId } }
  | { type: 'MVP_CONFIG_CHANGED'; payload: { configId: string; sizeId: TentSizeId; finalPrice: number } }
  | { type: 'MVP_ADDED_TO_CART'; payload: { sku: string; variantId: string; price: number; configId: string } }
  | { type: 'MVP_PDF_GENERATED'; payload: { configId: string } };

export function parseEmbedSettings(): EmbedSettings {
  if (typeof window === 'undefined') {
    return { isEmbedded: false, hideHeader: false, initialSize: '8x8', parentOrigin: '*' };
  }
  const params = new URLSearchParams(window.location.search);
  const embedParam = params.get('embed');
  const inIframe = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  const isEmbedded = embedParam === 'true' || embedParam === '1' || inIframe;
  const hideHeader = params.get('hideHeader') === 'true' || params.get('compact') === 'true';
  const rawSize = params.get('size');
  const initialSize: TentSizeId =
    rawSize === '5x5' || rawSize === '6.5x6.5' || rawSize === '8x8' ? rawSize : '8x8';

  return {
    isEmbedded,
    hideHeader,
    initialSize,
    parentOrigin: '*',
  };
}

export function postToParentHost(event: OutboundIframeEvent): void {
  if (typeof window === 'undefined' || window.parent === window) return;
  try {
    window.parent.postMessage(event, '*');
  } catch {
    // Ignore cross-origin postMessage restriction
  }
}

export function useIframeHostBridge(
  onRemoteSizeChange: (sizeId: TentSizeId) => void,
  onRemoteLoadConfig: (config: TentConfiguration) => void
): EmbedSettings {
  const [settings] = useState<EmbedSettings>(() => parseEmbedSettings());

  useEffect(() => {
    const handleMessage = (ev: MessageEvent) => {
      if (!ev.data || typeof ev.data !== 'object') return;
      const msg = ev.data as { type?: string; payload?: unknown };
      if (msg.type === 'MVP_SET_SIZE' && typeof msg.payload === 'string') {
        const s = msg.payload;
        if (s === '5x5' || s === '6.5x6.5' || s === '8x8') {
          onRemoteSizeChange(s);
        }
      } else if (msg.type === 'MVP_LOAD_CONFIG' && msg.payload && typeof msg.payload === 'object') {
        onRemoteLoadConfig(msg.payload as TentConfiguration);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onRemoteSizeChange, onRemoteLoadConfig]);

  return settings;
}
