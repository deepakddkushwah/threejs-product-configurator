import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Info,
  Loader2,
  PackageCheck,
  ShoppingCart,
  Tag,
} from 'lucide-react';
import { useConfigurator } from '../../state/useConfiguratorStore';

interface RightSummaryPanelProps {
  onExportPdf: () => void;
  isExportingPdf: boolean;
}

export const RightSummaryPanel: React.FC<RightSummaryPanelProps> = ({
  onExportPdf,
  isExportingPdf,
}) => {
  const {
    product,
    configuration,
    activeSize,
    pricing,
    isPricingLoading,
    pricingError,
    isAddingToCart,
    addToShopifyCart,
    setNotes,
  } = useConfigurator();

  const [quantity, setQuantity] = useState(1);

  const customizedPanels = product.sections.filter(
    (s) => configuration.panels[s.id]?.hasCustomization
  );

  return (
    <aside className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      {/* Product Price Header */}
      <div className="border-b border-slate-100 pb-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800 ring-1 ring-amber-200">
            <Info className="h-3 w-3" />
            Demo / Mock Pricing
          </span>
          <span className="font-mono text-[11px] text-slate-400">{activeSize.sku}</span>
        </div>

        <div className="mt-2.5 flex items-baseline justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Estimated Unit Total</p>
            <div className="flex items-center gap-2">
              {isPricingLoading && !pricing ? (
                <div className="h-8 w-24 animate-pulse rounded bg-slate-200" />
              ) : (
                <span className="text-3xl font-extrabold tracking-tight text-slate-900">
                  ${pricing ? pricing.finalTotal.toFixed(2) : '—'}
                </span>
              )}
              {isPricingLoading && pricing && (
                <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
              )}
            </div>
          </div>

          {pricing && pricing.volumeDiscount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
              <Tag className="h-3 w-3" />
              Saved ${pricing.volumeDiscount}
            </span>
          )}
        </div>

        <p className="mt-1 text-[11px] text-slate-500">
          Calculated dynamically via REST Pricing Service ({pricing?.pricingTierLabel ?? 'Standard'}).
        </p>
      </div>

      {/* Pricing Error */}
      {pricingError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
          {pricingError}
        </div>
      )}

      {/* Itemized Price Breakdown */}
      <section className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
          Price Breakdown
        </h3>

        {pricing && (
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs">
            <div className="space-y-1.5">
              {pricing.lineItems.map((item) => (
                <div key={item.code} className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-slate-800">{item.label}</p>
                    {item.detail && <p className="text-[10px] text-slate-500">{item.detail}</p>}
                  </div>
                  <span className="shrink-0 font-semibold text-slate-900">
                    ${item.totalPrice.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>

            <div className="my-2.5 border-t border-slate-200" />

            <div className="space-y-1 text-[11px] text-slate-600">
              <div className="flex justify-between">
                <span>Base Product ({activeSize.id})</span>
                <span className="font-semibold text-slate-800">
                  ${pricing.basePrice.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Hardware Options</span>
                <span className="font-semibold text-slate-800">
                  ${pricing.optionsTotal.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Custom Print &amp; Artwork</span>
                <span className="font-semibold text-slate-800">
                  ${pricing.customizationTotal.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Add-Ons &amp; Services</span>
                <span className="font-semibold text-slate-800">
                  ${pricing.addonsTotal.toFixed(2)}
                </span>
              </div>
              {pricing.volumeDiscount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Full-Wrap Promo (4+ panels)</span>
                  <span className="font-bold">-${pricing.volumeDiscount.toFixed(2)}</span>
                </div>
              )}
            </div>

            <div className="mt-2.5 flex items-center justify-between border-t border-slate-300 pt-2 text-sm font-bold text-slate-900">
              <span>Final Total</span>
              <span>${pricing.finalTotal.toFixed(2)} USD</span>
            </div>
          </div>
        )}
      </section>

      {/* Active Customizations Summary */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Customized Panels ({customizedPanels.length}/8)
          </h3>
          <span className="text-[11px] text-slate-400">
            {pricing?.totalElementsCount ?? 0} element(s)
          </span>
        </div>

        {customizedPanels.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-3 text-center text-xs text-slate-500">
            Solid color canopy selected. Use the 2D Editor to add text or upload logos.
          </div>
        ) : (
          <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
            {customizedPanels.map((sec) => {
              const p = configuration.panels[sec.id];
              return (
                <div
                  key={sec.id}
                  className="flex items-start gap-2 rounded-lg border border-slate-200/80 bg-white px-2.5 py-2 text-xs"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900">{sec.label}</p>
                    <p className="truncate text-[11px] text-slate-500">
                      {p.textElements.length} text • {p.imageElements.length} logo(s)
                      {p.backgroundColor ? ` • BG ${p.backgroundColor}` : ''}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Production Notes */}
      <section>
        <label className="mb-1 block text-xs font-semibold text-slate-700">
          Production / Artwork Notes (Optional)
        </label>
        <textarea
          rows={2}
          value={configuration.notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Pantone color notes, bleed instructions, event deadline…"
          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
        />
      </section>

      {/* Quantity + Shopify Add to Cart + PDF */}
      <section className="space-y-2.5 border-t border-slate-100 pt-3">
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border border-slate-300 bg-white">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="px-2.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100"
            >
              −
            </button>
            <span className="w-8 text-center text-xs font-bold text-slate-900">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(99, q + 1))}
              className="px-2.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100"
            >
              +
            </button>
          </div>

          <button
            type="button"
            onClick={() => void addToShopifyCart(quantity)}
            disabled={isAddingToCart || !pricing}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
          >
            {isAddingToCart ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShoppingCart className="h-4 w-4" />
            )}
            <span>
              {isAddingToCart
                ? 'Adding to Cart…'
                : `Add to Cart — $${pricing ? (pricing.finalTotal * quantity).toFixed(2) : '0.00'}`}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={onExportPdf}
          disabled={isExportingPdf || !pricing}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
        >
          {isExportingPdf ? (
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
          ) : (
            <Download className="h-4 w-4 text-blue-600" />
          )}
          <span>
            {isExportingPdf ? 'Building PDF Proof…' : 'Download Configuration PDF'}
          </span>
        </button>

        <div className="flex items-start gap-2 rounded-lg bg-slate-50 p-2.5 text-[10px] leading-relaxed text-slate-500">
          <PackageCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span>
            <strong>Mock Shopify Sandbox:</strong> Clicking Add to Cart dispatches a structured
            Shopify line-item payload (variant ID, custom properties, &amp; JSON config) to a mock
            cart service. No live store checkout is connected.
          </span>
        </div>
      </section>
    </aside>
  );
};
