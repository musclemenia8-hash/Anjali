import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Lock,
  MessageCircle,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { toOptimizedImageUrl } from '../data/catalogue';
import { buildWhatsAppUrl, formatINR } from '../data/storefrontConfig';

const FIXED_SHIPPING_CHARGE = 100;
const COD_ADVANCE_AMOUNT = 100;

export const CartPage: React.FC = () => {
  const {
    cart,
    cartSubtotal,
    config,
    removeFromCart,
    navigate,
  } = useStore();

  const [paymentPreview, setPaymentPreview] = useState<'online' | 'cod'>('online');

  const shippingCharge = cart.length > 0 ? FIXED_SHIPPING_CHARGE : 0;
  const totalOrderValue = cartSubtotal + shippingCharge;
  const codAdvanceNow =
    paymentPreview === 'cod' && cart.length > 0
      ? Math.min(COD_ADVANCE_AMOUNT, totalOrderValue)
      : 0;
  const remainingCodBalance =
    paymentPreview === 'cod' && cart.length > 0
      ? Math.max(0, totalOrderValue - codAdvanceNow)
      : 0;
  const payableNow =
    paymentPreview === 'cod' ? codAdvanceNow : totalOrderValue;

  const whatsappSummary = cart
    .map(
      (item, idx) =>
        `${idx + 1}. ${item.name} (${item.code}) x 1 — ${formatINR(item.sellingPrice)}`
    )
    .join('\n');

  const whatsappBagMessage = [
    'Hello ANJALI JEWELS, I would like to place an order for my shopping bag:',
    '',
    whatsappSummary,
    '',
    `Subtotal: ${formatINR(cartSubtotal)}`,
    `Shipping Charges: ${formatINR(shippingCharge)}`,
    `Total Order Value: ${formatINR(totalOrderValue)}`,
    paymentPreview === 'cod'
      ? `Payment Preference: Cash on Delivery (₹100 Advance Online + ${formatINR(
          remainingCodBalance
        )} on Delivery)`
      : `Payment Preference: Full Online Payment (${formatINR(totalOrderValue)})`,
  ].join('\n');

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

            {/* Payment Method Preview Toggle */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#75685A]">
                Payment Method Preview
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentPreview('online')}
                  className={`px-3 py-2.5 rounded-md border text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer transition-colors ${
                    paymentPreview === 'online'
                      ? 'bg-[#34291F] text-[#F8F1E5] border-[#34291F]'
                      : 'bg-[#F3E9D9] text-[#34291F] border-[#B89A62]/45 hover:border-[#34291F]'
                  }`}
                >
                  Online Payment
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentPreview('cod')}
                  className={`px-3 py-2.5 rounded-md border text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer transition-colors ${
                    paymentPreview === 'cod'
                      ? 'bg-[#34291F] text-[#F8F1E5] border-[#34291F]'
                      : 'bg-[#F3E9D9] text-[#34291F] border-[#B89A62]/45 hover:border-[#34291F]'
                  }`}
                >
                  COD (₹100 Advance)
                </button>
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
                <span>Fixed Shipping Charges (Once per order)</span>
                <span className="font-semibold text-[#34291F] tabular-nums">
                  {formatINR(shippingCharge)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#B89A62]/25 text-base font-semibold text-[#34291F]">
                <span>Total Order Value</span>
                <span className="tabular-nums">{formatINR(totalOrderValue)}</span>
              </div>

              {paymentPreview === 'cod' ? (
                <div className="mt-2 p-3 rounded-lg bg-[#F3E9D9] border border-[#B89A62]/45 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between font-semibold text-[#34291F]">
                    <span>COD Advance Payable Now (Online)</span>
                    <span className="tabular-nums">{formatINR(codAdvanceNow)}</span>
                  </div>
                  <div className="flex items-center justify-between text-[#34291F]/85">
                    <span>Remaining COD Balance at Delivery</span>
                    <span className="font-semibold tabular-nums">
                      {formatINR(remainingCodBalance)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#75685A] pt-1">
                    No extra COD fee — ₹100 advance is deducted from your total order value.
                  </p>
                </div>
              ) : (
                <div className="mt-2 p-3 rounded-lg bg-[#F3E9D9] border border-[#B89A62]/45 space-y-1 text-xs">
                  <div className="flex items-center justify-between font-semibold text-[#34291F]">
                    <span>Payable Online Now</span>
                    <span className="tabular-nums">{formatINR(payableNow)}</span>
                  </div>
                  <div className="flex items-center justify-between text-[#75685A]">
                    <span>Remaining COD Balance</span>
                    <span className="tabular-nums">₹0</span>
                  </div>
                </div>
              )}
            </div>

            <p className="text-xs text-[#75685A] leading-relaxed">
              Apply boutique privilege code <strong className="text-[#34291F]">AJ ROYAL</strong> on the checkout page for a 5% courtesy saving on your product subtotal.
            </p>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => navigate({ type: 'checkout' })}
                className="w-full py-3.5 px-6 bg-[#34291F] text-[#F8F1E5] hover:bg-[#241C14] text-xs font-semibold tracking-[0.2em] uppercase rounded-md inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <a
                href={buildWhatsAppUrl(config.contact.whatsapp, whatsappBagMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 px-6 bg-[#F3E9D9] border border-[#B89A62]/60 text-[#34291F] hover:border-[#34291F] text-xs font-semibold tracking-[0.18em] uppercase rounded-md inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#34291F]" />
                <span>Order Bag on WhatsApp</span>
              </a>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
