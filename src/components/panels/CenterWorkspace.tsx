import React from 'react';
import { FabricPanelEditor } from '../../editor2d/FabricPanelEditor';
import { PanelSelectorGrid } from '../../editor2d/PanelSelectorGrid';
import { useConfigurator } from '../../state/useConfiguratorStore';
import { ProductViewport3D } from '../../three/ProductViewport3D';
import { ErrorBoundary } from '../ui/ErrorBoundary';

export const CenterWorkspace: React.FC = () => {
  const { viewMode } = useConfigurator();

  const viewportContainerClass =
    viewMode === '2d'
      ? 'pointer-events-none fixed -left-[9999px] top-0 h-[420px] w-[640px] opacity-0'
      : viewMode === '3d'
        ? 'h-[540px] lg:h-[680px]'
        : 'h-[360px] lg:h-[420px]';

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-3">
      {/* Always visible 8-Panel Tent Schematic Selector */}
      <PanelSelectorGrid />

      {/* 3D Viewer stays mounted offscreen in 2D mode so size/GLB state & PDF 3D snapshots stay instant */}
      <div className={viewportContainerClass} aria-hidden={viewMode === '2d'}>
        <ErrorBoundary fallbackTitle="3D Viewport Error">
          <ProductViewport3D />
        </ErrorBoundary>
      </div>

      {/* 2D Fabric.js Customization Editor Section */}
      {viewMode !== '3d' && (
        <ErrorBoundary fallbackTitle="2D Canvas Editor Error">
          <FabricPanelEditor />
        </ErrorBoundary>
      )}
    </main>
  );
};
