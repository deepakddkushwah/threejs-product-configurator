import React, { useState } from 'react';
import { Code2, ShoppingBag, Trash2, X } from 'lucide-react';
import { useConfigurator } from '../../state/useConfiguratorStore';

export const CartDrawerModal: React.FC = () => {
  const {
    cart,
    isCartOpen,
    setCartOpen,
    updateCartQuantity,
    removeCartItem,
    clearCart,
  } = useConfigurator();

  const [expandedJsonId, setExpandedJsonId] = useState<string | null>(null);
  const [checkoutNotice, setCheckoutNotice] = useState(false);

  if (!isCartOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-blue-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Mock Shopify Cart ({cart?.itemCount ?? 0})
              </h2>
              <p className="text-[11px] text-slate-500">
                Sandbox Ajax /cart/add.js payload preview — not connected to live store
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCartOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {!cart || cart.items.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
              <ShoppingBag className="h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-700">Your mock cart is empty</p>
              <p className="mt-1 text-xs text-slate-500">
                Customize your canopy tent and click Add to Cart to inspect the Shopify payload.
              </p>
            </div>
          ) : (
            cart.items.map((item) => {
              const showJson = expandedJsonId === item.lineItemId;
              return (
                <div
                  key={item.lineItemId}
                  className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm"
                >
                  <div className="flex gap-3">
                    {item.thumbnailDataUrl ? (
                      <img
                        src={item.thumbnailDataUrl}
                        alt={item.variantTitle}
                        className="h-20 w-24 shrink-0 rounded-lg border border-slate-200 bg-slate-50 object-contain"
                      />
                    ) : (
                      <div className="flex h-20 w-24 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-[10px] font-medium text-slate-400">
                        No Preview
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-xs font-bold text-slate-900">{item.productTitle}</h3>
                          <p className="text-[11px] font-medium text-blue-600">
                            {item.variantTitle}
                          </p>
                          <p className="font-mono text-[10px] text-slate-400">
                            Variant: {item.variantId}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void removeCartItem(item.lineItemId)}
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          title="Remove from cart"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="mt-2 space-y-0.5 text-[11px] text-slate-600">
                        <p>
                          <strong>Panels:</strong> {item.properties._customized_panels}
                        </p>
                        <p>
                          <strong>Base Color:</strong> {item.properties._canopy_color} •{' '}
                          <strong>Frame:</strong> {item.properties._frame_finish}
                        </p>
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="flex items-center rounded-md border border-slate-200">
                          <button
                            type="button"
                            onClick={() =>
                              void updateCartQuantity(item.lineItemId, item.quantity - 1)
                            }
                            className="px-2 py-0.5 text-xs font-bold text-slate-600 hover:bg-slate-100"
                          >
                            −
                          </button>
                          <span className="px-2 text-xs font-semibold text-slate-900">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void updateCartQuantity(item.lineItemId, item.quantity + 1)
                            }
                            className="px-2 py-0.5 text-xs font-bold text-slate-600 hover:bg-slate-100"
                          >
                            +
                          </button>
                        </div>

                        <span className="text-sm font-extrabold text-slate-900">
                          ${item.lineTotal.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Toggle Raw Shopify Line Item Payload */}
                  <div className="mt-3 border-t border-slate-100 pt-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedJsonId(showJson ? null : item.lineItemId)
                      }
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-600 hover:text-blue-700"
                    >
                      <Code2 className="h-3.5 w-3.5" />
                      {showJson
                        ? 'Hide Structured Shopify Properties'
                        : 'Inspect Shopify Line-Item Properties JSON'}
                    </button>

                    {showJson && (
                      <pre className="mt-2 max-h-56 overflow-auto rounded-lg bg-slate-900 p-2.5 text-[10px] leading-relaxed text-emerald-300">
                        {JSON.stringify(
                          {
                            id: item.variantId,
                            sku: item.sku,
                            quantity: item.quantity,
                            unitPrice: item.unitPrice,
                            properties: {
                              ...item.properties,
                              _config_json: JSON.parse(item.properties._config_json),
                              _pricing_breakdown_json: JSON.parse(
                                item.properties._pricing_breakdown_json
                              ),
                            },
                          },
                          null,
                          2
                        )}
                      </pre>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        {cart && cart.items.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50 p-5">
            <div className="mb-3 flex items-center justify-between text-sm font-bold text-slate-900">
              <span>Mock Subtotal</span>
              <span>${cart.subtotal.toFixed(2)} USD</span>
            </div>

            {checkoutNotice && (
              <div className="mb-3 rounded-lg border border-blue-200 bg-blue-50 p-2.5 text-xs text-blue-800">
                Mock Shopify checkout triggered! In production, this redirects to{' '}
                <code>cart.checkoutUrl</code> with all custom line-item properties attached.
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void clearCart()}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setCheckoutNotice(true)}
                className="flex-1 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800"
              >
                Simulate Shopify Checkout
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
