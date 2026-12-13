import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CreditCard,
  Lock,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { toOptimizedImageUrl } from '../data/catalogue';
import { formatINR } from '../data/storefrontConfig';

const FIXED_SHIPPING_CHARGE = 100;

export const CartPage: React.FC = () => {
  const {
    cart,
    cartSubtotal,
    removeFromCart,
    navigate,
  } = useStore();

  const shippingCharge = cart.length > 0 ? FIXED_SHIPPING_CHARGE : 0;
  const totalOrderValue = cartSubtotal + shippingCharge;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <button
        type="button"
        onClick={() => navigate({ type: 'home' })}
        className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] uppercase text-[#75685A] hover:text-[#34291F] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Continue Shopping</span>
      </button>

      <div className="border-b border-[#B89A62]/35 pb-5 mb-8">
        <p className="text-[11px] font-semibold tracking-[0.26em] uppercase text-[#34291F] mb-1">
          SHOPPING BAG
        </p>
        <h1 className="font-serif text-[32px] sm:text-[42px] font-semibold text-[#34291F]">
          Your Curated Selection
        </h1>
      </div>

      {cart.length === 0 ? (
        <div className="max-w-lg mx-auto text-center py-16 px-6 bg-[#F8F1E5] border border-[#B89A62]/40 rounded-2xl">
          <ShoppingBag className="w-10 h-10 text-[#D9A69A] mx-auto mb-4" strokeWidth={1.5} />
          <h2 className="font-serif text-2xl font-semibold text-[#34291F] mb-2">
            Your Shopping Bag is Empty
          </h2>
          <p className="text-sm text-[#75685A] mb-6">
            Discover our Bridal Sets, Royal Kundan necklaces, Temple Haars, and handcrafted jhumkas.
          </p>
          <button
            type="button"
            onClick={() =>
              navigate({
                type: 'collection',
                filter: 'all',
                title: 'All Jewellery Collections',
                subtitle: 'Curated ANJALI JEWELS boutique archive',
              })
            }
            className="px-7 py-3 bg-[#34291F] text-[#F8F1E5] hover:bg-[#241C14] text-xs font-semibold tracking-[0.2em] uppercase rounded-md transition-colors cursor-pointer"
          >
            Explore Collections
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Bag Items */}
          <div className="lg:col-span-7 space-y-4">
            <div className="px-4 py-2.5 rounded-lg bg-[#F8F1E5] border border-[#B89A62]/40 flex items-center gap-2 text-xs text-[#34291F]">
              <Lock className="w-3.5 h-3.5 text-[#34291F] shrink-0" />
              <span>
                Each boutique creation is limited to <strong>maximum 1 piece per product</strong> per order.
              </span>
            </div>

            {cart.map((item) => (
              <div
                key={item.productId}
                className="flex gap-4 p-4 bg-[#F8F1E5] border border-[#B89A62]/35 rounded-xl"
              >
                <button
                  type="button"
                  onClick={() =>
                    navigate({ type: 'product', productId: item.productId })
                  }
                  className="w-24 h-28 rounded-lg overflow-hidden bg-[#F0E1D4] shrink-0 cursor-pointer"
                >
                  <img
                    src={toOptimizedImageUrl(item.imageUrl)}
                    alt={item.name}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                </button>

                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#75685A]">
                          {item.category} · {item.code}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            navigate({
                              type: 'product',
                              productId: item.productId,
                            })
                          }
                          className="font-serif text-xl font-semibold text-[#34291F] hover:text-[#140B06] text-left cursor-pointer"
                        >
                          {item.name}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId)}
                        aria-label={`Remove ${item.name}`}
                        className="p-1.5 text-[#75685A] hover:text-[#34291F] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 mt-2 border-t border-[#B89A62]/20">
                    {/* Fixed Quantity = 1 (Max 1 piece per design) */}
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-[#B89A62]/45 bg-[#F3E9D9] text-xs font-semibold text-[#34291F]">
                      <span>Qty: 1</span>
                      <span className="text-[10px] font-normal text-[#75685A]">
                        (Max 1 piece)
                      </span>
                    </div>

                    <div className="text-right">
                      <p className="text-base font-semibold text-[#34291F] tabular-nums">
                        {formatINR(item.sellingPrice)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Order Summary */}
          <aside className="lg:col-span-5 bg-[#F8F1E5] border border-[#B89A62]/45 rounded-2xl p-6 space-y-5">
            <h2 className="font-serif text-2xl font-semibold text-[#34291F] border-b border-[#B89A62]/30 pb-3">
              Order Summary
            </h2>

            {/* Prepaid Only Policy Notice */}
            <div className="p-3.5 rounded-xl bg-[#F3E9D9] border border-[#B89A62]/45 flex items-start gap-2.5 text-xs text-[#34291F]">
              <CreditCard className="w-4 h-4 text-[#5E1928] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold uppercase tracking-[0.14em]">
                  PREPAID ORDERS ONLY
                </p>
                <p className="text-[#4A3326] leading-relaxed">
                  All ANJALI JEWELS orders are strictly PREPAID with fixed ₹100
                  insured pan-India shipping applied once per order.
                </p>
              </div>
            </div>

            {/* Pricing Breakdown */}
            <div className="space-y-2.5 text-sm border-y border-[#B89A62]/30 py-4">
              <div className="flex items-center justify-between text-[#34291F]/85">
                <span>Product Subtotal ({cart.length} {cart.length === 1 ? 'piece' : 'pieces'})</span>
                <span className="font-medium tabular-nums">
                  {formatINR(cartSubtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#34291F]/85">
                <span>Shipping Charges (Fixed once per order)</span>
                <span className="font-semibold text-[#34291F] tabular-nums">
                  + {formatINR(shippingCharge)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2.5 border-t border-[#B89A62]/25 text-base font-bold text-[#1E120B]">
                <span>Final Order Amount</span>
                <span className="tabular-nums">{formatINR(totalOrderValue)}</span>
              </div>
            </div>

            <p className="text-xs text-[#75685A] leading-relaxed">
              Apply boutique privilege code <strong className="text-[#34291F]">AJ ROYAL</strong> on the checkout page for a 5% courtesy saving on your product subtotal.
            </p>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => navigate({ type: 'checkout' })}
                className="w-full py-3.5 px-6 btn-maroon text-xs font-bold tracking-[0.2em] uppercase rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Proceed to Prepaid Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
