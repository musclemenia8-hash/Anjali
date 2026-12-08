import React, { useState } from 'react';
import {
  ArrowLeft,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppUrl, formatINR } from '../data/storefrontConfig';

export const CartPage: React.FC = () => {
  const {
    cart,
    cartSubtotal,
    config,
    updateCartQuantity,
    removeFromCart,
    navigate,
    navigateByDestination,
  } = useStore();

  const [paymentPreview, setPaymentPreview] = useState<'online' | 'cod'>('online');
  const codCharge = paymentPreview === 'cod' && cart.length > 0 ? 100 : 0;
  const finalTotal = cartSubtotal + codCharge;

  const whatsappSummary = cart
    .map(
      (item) =>
        `• ${item.name} (${item.code}) x${item.quantity} — ${formatINR(item.sellingPrice * item.quantity)}`
    )
    .join('\n');

  const whatsappBagMessage = `Hello ANJALI JEWELS, I would like to order the following pieces from my shopping bag:\n${whatsappSummary}\nEstimated Total: ${formatINR(finalTotal)} (${paymentPreview === 'cod' ? 'COD incl. ₹100 fee' : 'Online Payment'}).`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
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
          BOUTIQUE BAG
        </p>
        <h1 className="font-serif text-[32px] sm:text-[42px] font-semibold text-[#34291F]">
          Your Shopping Bag
        </h1>
      </div>

      {cart.length === 0 ? (
        <div className="max-w-lg mx-auto bg-[#F8F1E5] border border-[#B89A62]/40 rounded-2xl p-10 text-center my-10">
          <ShoppingBag className="w-9 h-9 text-[#D9A69A] mx-auto mb-3" />
          <h2 className="font-serif text-2xl font-semibold text-[#34291F] mb-2">
            Your Shopping Bag is Empty
          </h2>
          <p className="text-sm text-[#75685A] mb-6 leading-relaxed">
            Explore our curated collections of Bridal Sets, Royal Kundan, Polki-Inspired, Temple Jewellery, Bangles, and Earrings.
          </p>
          <button
            type="button"
            onClick={() => navigateByDestination('all')}
            className="btn-dusty-rose px-7 py-3 text-xs font-semibold tracking-[0.2em] uppercase rounded-[6px] cursor-pointer"
          >
            Explore Jewellery
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Cart Items */}
          <div className="lg:col-span-8 space-y-4">
            {cart.map((item) => (
              <div
                key={item.productId}
                className="bg-[#F8F1E5] border border-[#B89A62]/35 rounded-xl p-4 sm:p-5 flex gap-4 sm:gap-5 items-center"
              >
                <button
                  type="button"
                  onClick={() => navigate({ type: 'product', productId: item.productId })}
                  className="w-24 h-28 sm:w-28 sm:h-32 rounded-lg overflow-hidden bg-[#34291F]/10 shrink-0 cursor-pointer"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                </button>

                <div className="flex-1 min-w-0">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#75685A] truncate">
                    {item.category} · {item.code}
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate({ type: 'product', productId: item.productId })}
                    className="text-left cursor-pointer"
                  >
                    <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#34291F] hover:text-[#34291F] truncate">
                      {item.name}
                    </h2>
                  </button>
                  <p className="text-base font-semibold text-[#34291F] mt-1 tabular-nums">
                    {formatINR(item.sellingPrice)}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex items-center border border-[#B89A62]/45 rounded-md bg-[#F3E9D9]">
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.productId, item.quantity - 1)}
                        aria-label={`Decrease quantity of ${item.name}`}
                        className="w-9 h-9 flex items-center justify-center text-[#34291F] hover:text-[#34291F] cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-9 text-center text-sm font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.productId, item.quantity + 1)}
                        aria-label={`Increase quantity of ${item.name}`}
                        className="w-9 h-9 flex items-center justify-center text-[#34291F] hover:text-[#34291F] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="text-sm font-semibold text-[#34291F] tabular-nums">
                        {formatINR(item.sellingPrice * item.quantity)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId)}
                        aria-label={`Remove ${item.name} from bag`}
                        className="inline-flex items-center gap-1 text-xs text-[#75685A] hover:text-[#34291F] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span className="hidden sm:inline">Remove</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Order Summary Sidebar */}
          <aside className="lg:col-span-4 bg-[#F8F1E5] border border-[#B89A62]/45 rounded-2xl p-6 space-y-5 lg:sticky lg:top-24">
            <h2 className="font-serif text-2xl font-semibold text-[#34291F]">
              Order Summary
            </h2>

            {/* Delivery Payment Preview Toggle */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#75685A]">
                Payment Preference Preview
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentPreview('online')}
                  className={`py-2 px-3 rounded-md text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer ${
                    paymentPreview === 'online'
                      ? 'bg-[#34291F] text-[#F8F1E5]'
                      : 'bg-[#F3E9D9] text-[#34291F]'
                  }`}
                >
                  Online (₹0 COD)
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentPreview('cod')}
                  className={`py-2 px-3 rounded-md text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer ${
                    paymentPreview === 'cod'
                      ? 'bg-[#34291F] text-[#F8F1E5]'
                      : 'bg-[#F3E9D9] text-[#34291F]'
                  }`}
                >
                  COD (+₹100)
                </button>
              </div>
            </div>

            <div className="space-y-2.5 text-sm border-t border-[#B89A62]/25 pt-4">
              <div className="flex justify-between">
                <span className="text-[#75685A]">Subtotal</span>
                <span className="font-semibold text-[#34291F] tabular-nums">
                  {formatINR(cartSubtotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#75685A]">Insured Shipping</span>
                <span className="font-medium text-[#34291F]">Complimentary</span>
              </div>
              {codCharge > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#75685A]">Cash on Delivery Charge</span>
                  <span className="font-semibold text-[#34291F] tabular-nums">
                    {formatINR(codCharge)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-base font-semibold pt-3 border-t border-[#B89A62]/30">
                <span>Estimated Payable</span>
                <span className="text-[#34291F] tabular-nums">
                  {formatINR(finalTotal)}
                </span>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <button
                type="button"
                onClick={() => navigate({ type: 'checkout' })}
                className="btn-dusty-rose w-full py-3.5 text-xs font-semibold tracking-[0.2em] uppercase rounded-[6px] cursor-pointer"
              >
                Proceed to Checkout
              </button>

              <a
                href={buildWhatsAppUrl(config.contact.whatsapp, whatsappBagMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 border border-[#34291F]/45 text-[#34291F] hover:bg-[#34291F] hover:text-[#F8F1E5] text-xs font-semibold tracking-[0.18em] uppercase rounded-md transition-colors inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Order Bag via WhatsApp</span>
              </a>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
