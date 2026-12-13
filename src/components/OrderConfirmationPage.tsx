import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MapPin,
  MessageCircle,
  Package,
  ShoppingBag,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { toOptimizedImageUrl } from '../data/catalogue';
import {
  buildPrepaidWhatsAppOrderMessage,
  buildWhatsAppUrl,
  formatINR,
} from '../data/storefrontConfig';
import type { Order } from '../types';

interface OrderConfirmationPageProps {
  order: Order;
}

export const OrderConfirmationPage: React.FC<OrderConfirmationPageProps> = ({
  order,
}) => {
  const { config, navigate, showToast } = useStore();
  const [copiedSummary, setCopiedSummary] = useState(false);

  const isPaid = order.paymentStatus === 'paid';

  const whatsappOrderMessage = buildPrepaidWhatsAppOrderMessage({
    orderId: order.orderId,
    customerName: order.customerName,
    mobile: order.mobile,
    houseFlat: order.houseFlat,
    streetLocality: order.streetLocality,
    landmark: order.landmark,
    city: order.city,
    state: order.state,
    pinCode: order.pinCode,
    deliveryInstructions: order.deliveryInstructions,
    items: order.items,
    subtotal: order.subtotal,
    discountCode: order.discountCode,
    discountAmount: order.discountAmount,
    shippingCharge: order.shippingCharge,
    totalAmount: order.totalAmount,
  });

  const whatsappOrderUrl = buildWhatsAppUrl(
    config.contact.whatsapp,
    whatsappOrderMessage
  );

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(whatsappOrderMessage);
      setCopiedSummary(true);
      showToast('Order summary copied to clipboard.');
      window.setTimeout(() => setCopiedSummary(false), 2600);
    } catch {
      showToast('Please click "Open WhatsApp to Send Order" to continue.');
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="bg-[#F8F1E5] border border-[#B89A62]/50 rounded-2xl p-6 sm:p-10 space-y-7">
        {/* Status Header — Never falsely marks pending WhatsApp-initiated orders as Paid */}
        <div className="text-center space-y-3 border-b border-[#B89A62]/30 pb-6">
          {isPaid ? (
            <CheckCircle2
              className="w-12 h-12 text-[#2D6A4F] mx-auto"
              strokeWidth={1.6}
            />
          ) : (
            <Clock
              className="w-12 h-12 text-[#8F5B1E] mx-auto"
              strokeWidth={1.6}
            />
          )}

          <p className="text-[11px] font-bold tracking-[0.28em] uppercase text-[#5E1928]">
            {isPaid
              ? 'PREPAID ORDER CONFIRMED · PAYMENT VERIFIED'
              : 'PREPAID ORDER INITIATED · AWAITING PAYMENT'}
          </p>

          <h1 className="font-serif text-[30px] sm:text-[40px] font-semibold text-[#1E120B] leading-tight">
            {isPaid
              ? `Thank You, ${order.customerName}`
              : `Complete Your Prepaid Order, ${order.customerName}`}
          </h1>

          <p className="text-sm text-[#4A3326] max-w-lg mx-auto leading-relaxed">
            {isPaid
              ? 'Your prepaid payment has been verified and your ANJALI JEWELS order is confirmed for insured pan-India dispatch.'
              : 'Your order reference has been generated with status Awaiting Payment. Please send the prefilled order message to ANJALI JEWELS so our team can confirm availability and share prepaid payment instructions.'}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <div className="inline-block px-4 py-1.5 rounded-md bg-[#F3E9D9] border border-[#B89A62]/50 text-xs font-semibold tracking-[0.16em] uppercase text-[#34291F] tabular-nums">
              Order Ref: {order.orderId}
            </div>
            <div
              className={`inline-block px-4 py-1.5 rounded-md border text-xs font-semibold tracking-[0.14em] uppercase ${
                isPaid
                  ? 'bg-[#EEF6F0] border-[#2D6A4F]/40 text-[#2D6A4F]'
                  : 'bg-[#FBF3E4] border-[#B8893A]/55 text-[#7C4E12]'
              }`}
            >
              {isPaid ? 'Payment Verified' : 'Status: Awaiting Payment'}
            </div>
            {order.transactionId && (
              <div className="inline-block px-4 py-1.5 rounded-md bg-[#F3E9D9] border border-[#2D6A4F]/40 text-xs font-semibold tracking-[0.14em] uppercase text-[#2D6A4F] tabular-nums">
                Txn: {order.transactionId}
              </div>
            )}
          </div>
        </div>

        {/* Direct WhatsApp Launch & Fallback Controls for Pending Prepaid Orders */}
        {!isPaid && (
          <div className="p-5 rounded-xl bg-[#EFE4D1] border border-[#C0A885] space-y-3.5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#5E1928]">
              Next Step — Send Your Prefilled Order Summary
            </p>
            <p className="text-xs sm:text-sm text-[#3D251C] leading-relaxed">
              Your complete order details have been prefilled. If WhatsApp did not
              open automatically, tap the button below to launch WhatsApp (Mobile
              App or WhatsApp Web) or copy your order summary directly. Your
              shopping bag remains saved if you return to make changes.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <a
                href={whatsappOrderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-3.5 px-5 btn-maroon text-xs font-bold tracking-[0.18em] uppercase rounded-lg inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Open WhatsApp to Send Order</span>
              </a>

              <button
                type="button"
                onClick={() => void handleCopySummary()}
                className="py-3.5 px-5 bg-[#FAF4EB] border border-[#8D6F47]/65 text-[#1E120B] hover:border-[#5E1928] text-xs font-bold tracking-[0.16em] uppercase rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {copiedSummary ? (
                  <>
                    <Check className="w-4 h-4 text-[#2D6A4F]" />
                    <span>Summary Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#5E1928]" />
                    <span>Copy Order Summary</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Itemized Summary */}
        <div className="space-y-4">
          <h2 className="font-serif text-xl font-semibold text-[#34291F]">
            Itemized Order Summary
          </h2>
          <div className="space-y-3">
            {order.items.map((item) => (
              <div
                key={item.productId}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={toOptimizedImageUrl(item.imageUrl)}
                    alt={item.name}
                    loading="lazy"
                    decoding="async"
                    className="w-12 h-14 rounded object-cover bg-[#F0E1D4] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-serif text-base font-semibold text-[#34291F] truncate">
                      {item.name}
                    </p>
                    <p className="text-xs text-[#75685A] tabular-nums">
                      {item.code} · Qty {item.quantity} ×{' '}
                      {formatINR(item.sellingPrice)}
                    </p>
                  </div>
                </div>
                <span className="font-semibold text-[#34291F] tabular-nums">
                  {formatINR(item.sellingPrice * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-2 text-sm border-t border-[#B89A62]/30 pt-4">
            <div className="flex justify-between text-[#34291F]/80">
              <span>Product Subtotal</span>
              <span className="tabular-nums">{formatINR(order.subtotal)}</span>
            </div>
            {order.discountAmount > 0 && (
              <div className="flex justify-between text-[#2D6A4F]">
                <span>Privilege Discount ({order.discountCode})</span>
                <span className="tabular-nums">
                  - {formatINR(order.discountAmount)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-[#34291F]/80">
              <span>Shipping Charges (Fixed once per order)</span>
              <span className="tabular-nums font-medium">
                + {formatINR(order.shippingCharge)}
              </span>
            </div>
            <div className="flex justify-between text-[#34291F]/80">
              <span>Order Type</span>
              <span className="font-bold tracking-[0.08em] uppercase text-[#5E1928]">
                PREPAID
              </span>
            </div>
            <div className="flex justify-between text-base font-bold text-[#1E120B] pt-2 border-t border-[#B89A62]/30">
              <span>
                {isPaid
                  ? 'Final Total Paid'
                  : 'Final Order Amount (Awaiting Payment)'}
              </span>
              <span
                className={`tabular-nums ${
                  isPaid ? 'text-[#2D6A4F]' : 'text-[#5E1928]'
                }`}
              >
                {formatINR(order.totalAmount)}
              </span>
            </div>
          </div>
        </div>

        {/* Shipping Destination */}
        <div className="p-4 rounded-xl bg-[#F3E9D9] border border-[#B89A62]/35 flex items-start gap-3 text-sm">
          <MapPin className="w-5 h-5 text-[#34291F] shrink-0 mt-0.5" />
          <div className="space-y-0.5 text-[#34291F]">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#75685A]">
              Delivery Address
            </p>
            <p className="font-semibold">{order.customerName}</p>
            <p>
              {order.houseFlat}, {order.streetLocality}
              {order.landmark ? `, ${order.landmark}` : ''}
            </p>
            <p>
              {order.city}, {order.state} – {order.pinCode}
            </p>
            <p className="text-xs text-[#75685A] pt-1">
              Mobile: {order.mobile} · Email: {order.email}
            </p>
          </div>
        </div>

        {/* Secondary Navigation Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate({ type: 'cart' })}
            className="py-3 px-4 bg-[#F3E9D9] border border-[#B89A62]/60 text-[#34291F] hover:border-[#34291F] text-xs font-semibold tracking-[0.16em] uppercase rounded-md inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>View My Bag</span>
          </button>

          <button
            type="button"
            onClick={() => navigate({ type: 'account', tab: 'orders' })}
            className="py-3 px-4 bg-[#F3E9D9] border border-[#B89A62]/60 text-[#34291F] hover:border-[#34291F] text-xs font-semibold tracking-[0.16em] uppercase rounded-md inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Package className="w-4 h-4" />
            <span>My Orders</span>
          </button>

          <button
            type="button"
            onClick={() => navigate({ type: 'home' })}
            className="py-3 px-4 border border-[#34291F]/35 text-[#34291F] hover:border-[#34291F] text-xs font-semibold tracking-[0.16em] uppercase rounded-md inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span>Continue Shopping</span>
          </button>
        </div>
      </div>
    </div>
  );
};
