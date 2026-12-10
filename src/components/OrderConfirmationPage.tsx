import React from 'react';
import {
  CheckCircle2,
  MapPin,
  MessageCircle,
  Package,
  ShoppingBag,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { toOptimizedImageUrl } from '../data/catalogue';
import { buildWhatsAppUrl, formatINR } from '../data/storefrontConfig';
import type { Order } from '../types';

interface OrderConfirmationPageProps {
  order: Order;
}

export const OrderConfirmationPage: React.FC<OrderConfirmationPageProps> = ({
  order,
}) => {
  const { config, navigate } = useStore();

  const codAdvancePaid =
    order.codAdvancePaid ?? (order.paymentMethod === 'cod' ? 100 : 0);
  const remainingCodAmount =
    order.remainingCodAmount ??
    (order.paymentMethod === 'cod'
      ? Math.max(0, order.totalAmount - codAdvancePaid)
      : 0);

  const whatsappConfirmMsg = [
    `Hello ANJALI JEWELS, I have placed order #${order.orderId}.`,
    `Name: ${order.customerName}`,
    `Items: ${order.items.map((i) => `${i.name} (Qty 1)`).join(', ')}`,
    `Shipping Charges: ${formatINR(order.shippingCharge)}`,
    `Total Order Value: ${formatINR(order.totalAmount)}`,
    order.paymentMethod === 'cod'
      ? `Payment: Cash on Delivery — ₹100 Advance Paid Online (Txn: ${
          order.transactionId || 'Verified'
        }) | Remaining COD at Delivery: ${formatINR(remainingCodAmount)}`
      : `Payment: Full Online Payment Completed (Txn: ${
          order.transactionId || 'Verified'
        })`,
    `Delivery City: ${order.city}, ${order.state} - ${order.pinCode}`,
  ].join('\n');

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="bg-[#F8F1E5] border border-[#B89A62]/50 rounded-2xl p-6 sm:p-10 space-y-7">
        {/* Confirmation Header */}
        <div className="text-center space-y-3 border-b border-[#B89A62]/30 pb-6">
          <CheckCircle2
            className="w-12 h-12 text-[#2D6A4F] mx-auto"
            strokeWidth={1.6}
          />
          <p className="text-[11px] font-semibold tracking-[0.28em] uppercase text-[#34291F]">
            ORDER CONFIRMED
          </p>
          <h1 className="font-serif text-[30px] sm:text-[40px] font-semibold text-[#34291F] leading-tight">
            Thank You, {order.customerName}
          </h1>
          <p className="text-sm text-[#75685A] max-w-md mx-auto">
            {order.paymentMethod === 'cod'
              ? `Your ₹100 COD Advance has been verified. Your ANJALI JEWELS piece is now reserved for dispatch with ${formatINR(
                  remainingCodAmount
                )} payable at delivery.`
              : 'Your full online payment has been verified and your ANJALI JEWELS order is confirmed for dispatch.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <div className="inline-block px-4 py-1.5 rounded-md bg-[#F3E9D9] border border-[#B89A62]/45 text-xs font-semibold tracking-[0.18em] uppercase text-[#34291F] tabular-nums">
              Order ID: {order.orderId}
            </div>
            {order.transactionId && (
              <div className="inline-block px-4 py-1.5 rounded-md bg-[#F3E9D9] border border-[#2D6A4F]/40 text-xs font-semibold tracking-[0.14em] uppercase text-[#2D6A4F] tabular-nums">
                Txn: {order.transactionId}
              </div>
            )}
          </div>
        </div>

        {/* Itemized Summary */}
        <div className="space-y-4">
          <h2 className="font-serif text-xl font-semibold text-[#34291F]">
            Itemized Receipt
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
                      {item.code} · Qty 1 × {formatINR(item.sellingPrice)}
                    </p>
                  </div>
                </div>
                <span className="font-semibold text-[#34291F] tabular-nums">
                  {formatINR(item.sellingPrice)}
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
              <span>Fixed Shipping Charges (Once per order)</span>
              <span className="tabular-nums font-medium">
                + {formatINR(order.shippingCharge)}
              </span>
            </div>
            <div className="flex justify-between text-[#34291F]/80">
              <span>Payment Method</span>
              <span className="font-semibold text-[#34291F]">
                {order.paymentMethod === 'cod'
                  ? 'Cash on Delivery (COD)'
                  : 'Full Online Payment'}
              </span>
            </div>
            <div className="flex justify-between text-base font-semibold text-[#34291F] pt-2 border-t border-[#B89A62]/30">
              <span>Total Order Value</span>
              <span className="tabular-nums">{formatINR(order.totalAmount)}</span>
            </div>

            {order.paymentMethod === 'cod' ? (
              <div className="mt-2 p-3.5 rounded-lg bg-[#F3E9D9] border border-[#B89A62]/45 space-y-1.5 text-xs">
                <div className="flex justify-between font-semibold text-[#2D6A4F]">
                  <span>COD Advance Paid Online</span>
                  <span className="tabular-nums">{formatINR(codAdvancePaid)}</span>
                </div>
                <div className="flex justify-between font-semibold text-[#34291F]">
                  <span>Remaining COD Payable at Delivery</span>
                  <span className="tabular-nums">
                    {formatINR(remainingCodAmount)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="mt-2 p-3.5 rounded-lg bg-[#F3E9D9] border border-[#B89A62]/45 space-y-1 text-xs">
                <div className="flex justify-between font-semibold text-[#2D6A4F]">
                  <span>Amount Paid Online</span>
                  <span className="tabular-nums">{formatINR(order.totalAmount)}</span>
                </div>
                <div className="flex justify-between text-[#75685A]">
                  <span>Remaining COD Balance</span>
                  <span className="tabular-nums">₹0</span>
                </div>
              </div>
            )}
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

        {/* Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <a
            href={buildWhatsAppUrl(config.contact.whatsapp, whatsappConfirmMsg)}
            target="_blank"
            rel="noopener noreferrer"
            className="py-3 px-4 bg-[#34291F] text-[#F8F1E5] hover:bg-[#241C14] text-xs font-semibold tracking-[0.16em] uppercase rounded-md inline-flex items-center justify-center gap-2 transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Share on WhatsApp</span>
          </a>

          <button
            type="button"
            onClick={() => navigate({ type: 'account', tab: 'orders' })}
            className="py-3 px-4 bg-[#F3E9D9] border border-[#B89A62]/60 text-[#34291F] hover:border-[#34291F] text-xs font-semibold tracking-[0.16em] uppercase rounded-md inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Package className="w-4 h-4" />
            <span>View My Orders</span>
          </button>

          <button
            type="button"
            onClick={() => navigate({ type: 'home' })}
            className="py-3 px-4 border border-[#34291F]/30 text-[#34291F] hover:border-[#34291F] text-xs font-semibold tracking-[0.16em] uppercase rounded-md inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Continue Shopping</span>
          </button>
        </div>
      </div>
    </div>
  );
};
