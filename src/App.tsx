import React, { useCallback, useState } from 'react';
import { HeaderBar } from './components/layout/HeaderBar';
import { CartDrawerModal } from './components/modals/CartDrawerModal';
import { CenterWorkspace } from './components/panels/CenterWorkspace';
import { LeftOptionsPanel } from './components/panels/LeftOptionsPanel';
import { RightSummaryPanel } from './components/panels/RightSummaryPanel';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { generateConfigurationPdf } from './pdf/generateConfigPdf';
import { ConfiguratorProvider, useConfigurator } from './state/useConfiguratorStore';
import { useIframeHostBridge } from './utils/iframeBridge';

const ConfiguratorShell: React.FC = () => {
  const {
    configuration,
    activeSize,
    pricing,
    capture3DScreenshot,
    setSize,
    loadConfiguration,
  } = useConfigurator();

  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const embedSettings = useIframeHostBridge(setSize, loadConfiguration);

  const handleExportPdf = useCallback(async () => {
    if (!pricing) return;
    setIsExportingPdf(true);
    setPdfError(null);
    try {
      const screenshot3DDataUrl = capture3DScreenshot();
      await generateConfigurationPdf({
        configuration,
        activeSize,
        pricing,
        screenshot3DDataUrl,
      });
    } catch (err) {
      console.error('PDF generation failed:', err);
      setPdfError(err instanceof Error ? err.message : 'Unable to generate PDF');
    } finally {
      setIsExportingPdf(false);
    }
  }, [pricing, capture3DScreenshot, configuration, activeSize]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <HeaderBar
        isEmbedded={embedSettings.isEmbedded}
        hideHeader={embedSettings.hideHeader}
        onExportPdf={() => void handleExportPdf()}
        isExportingPdf={isExportingPdf}
      />

      {pdfError && (
        <div className="mx-auto mt-3 max-w-[1640px] px-4">
          <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">
            <span>PDF Export Error: {pdfError}</span>
            <button
              type="button"
              onClick={() => setPdfError(null)}
              className="font-bold underline"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div
        className={`mx-auto grid max-w-[1640px] grid-cols-1 gap-4 px-4 ${
          embedSettings.isEmbedded ? 'py-3' : 'py-4'
        } lg:grid-cols-[310px_minmax(0,1fr)_330px]`}
      >
        {/* Left: Product Variants, Colors, Hardware & Add-ons */}
        <div className="order-2 lg:order-1">
          <LeftOptionsPanel />
        </div>

        {/* Center: 3D Product Preview + 2D Fabric.js Panel Editor */}
        <div className="order-1 min-w-0 lg:order-2">
          <CenterWorkspace />
        </div>

        {/* Right: Dynamic Pricing Breakdown, Summary, Shopify Add to Cart & PDF */}
        <div className="order-3">
          <RightSummaryPanel
            onExportPdf={() => void handleExportPdf()}
            isExportingPdf={isExportingPdf}
          />
        </div>
      </div>

      <CartDrawerModal />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary fallbackTitle="Configurator Application Error">
      <ConfiguratorProvider>
        <ConfiguratorShell />
      </ConfiguratorProvider>
    </ErrorBoundary>
  );
};

export default App;
