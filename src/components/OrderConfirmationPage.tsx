import React from 'react';
import { CheckCircle2, MessageCircle, Package } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppUrl, formatINR } from '../data/storefrontConfig';
import type { Order } from '../types';

interface OrderConfirmationPageProps {
  order: Order;
}

export const OrderConfirmationPage: React.FC<OrderConfirmationPageProps> = ({
  order,
}) => {
  const { config, navigate } = useStore();

  const itemsText = order.items
    .map((i) => `• ${i.name} (${i.code}) x${i.quantity}`)
    .join('\n');

  const whatsappReceiptMessage = `Hello ANJALI JEWELS, I have placed Order #${order.orderId}.\nItems:\n${itemsText}\nPayment: ${
    order.paymentMethod === 'cod' ? 'Cash on Delivery (incl. ₹100 COD fee)' : 'Online Payment'
  }\nTotal Payable: ${formatINR(order.totalAmount)}\nCity: ${order.city}, ${order.pinCode}. Please confirm dispatch details.`;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
      <div className="bg-[#F8F1E5] border border-[#B89A62]/50 rounded-2xl p-6 sm:p-10 space-y-6">
        <div className="text-center space-y-3 pb-6 border-b border-[#B89A62]/30">
          <CheckCircle2 className="w-12 h-12 text-[#34291F] mx-auto" strokeWidth={1.6} />
          <p className="text-[11px] font-semibold tracking-[0.28em] uppercase text-[#34291F]">
            ORDER RECORDED SUCCESSFULLY
          </p>
          <h1 className="font-serif text-[32px] sm:text-[40px] font-semibold text-[#34291F]">
            Thank You, {order.customerName}
          </h1>
          <p className="text-sm text-[#75685A] max-w-lg mx-auto leading-relaxed">
            Your order has been securely saved to ANJALI JEWELS boutique records. Our team in Janakpuri, New Delhi will review and coordinate dispatch promptly.
          </p>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#F3E9D9] border border-[#B89A62]/45 text-xs font-semibold tracking-[0.18em] uppercase text-[#34291F] tabular-nums">
            <Package className="w-4 h-4 text-[#34291F]" />
            <span>Order ID: {order.orderId}</span>
          </div>
        </div>

        {/* Itemized Receipt */}
        <div className="space-y-3">
          <h2 className="text-xs font-semibold tracking-[0.22em] uppercase text-[#34291F]">
            ITEMS IN YOUR ORDER
          </h2>
          <div className="divide-y divide-[#B89A62]/25">
            {order.items.map((item) => (
              <div key={item.productId} className="py-3 flex items-center justify-between gap-3 text-sm">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-12 h-14 rounded object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-serif text-lg font-semibold text-[#34291F] truncate">
                      {item.name}
                    </p>
                    <p className="text-xs text-[#75685A] tabular-nums">
                      {item.code} · Qty {item.quantity}
                    </p>
                  </div>
                </div>
                <span className="font-semibold text-[#34291F] tabular-nums shrink-0">
                  {formatINR(item.sellingPrice * item.quantity)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Totals & Shipping Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-5 border-t border-[#B89A62]/30 text-sm">
          <div>
            <h3 className="text-xs font-semibold tracking-[0.2em] uppercase text-[#34291F] mb-2">
              DELIVERY ADDRESS
            </h3>
            <p className="text-[#34291F] font-medium">{order.customerName}</p>
            <p className="text-[#75685A] leading-relaxed">
              {order.houseFlat}, {order.streetLocality}
              {order.landmark ? `, ${order.landmark}` : ''}
              <br />
              {order.city}, {order.state} — {order.pinCode}
            </p>
            <p className="text-[#75685A] mt-1 tabular-nums">{order.mobile}</p>
            <p className="text-[#75685A]">{order.email}</p>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold tracking-[0.2em] uppercase text-[#34291F] mb-2">
              PAYMENT SUMMARY
            </h3>
            <div className="flex justify-between">
              <span className="text-[#75685A]">Method</span>
              <span className="font-medium text-[#34291F]">
                {order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online Payment'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#75685A]">Subtotal</span>
              <span className="tabular-nums">{formatINR(order.subtotal)}</span>
            </div>
            {order.discountAmount > 0 && (
              <div className="flex justify-between text-[#34291F]">
                <span>Discount ({order.discountCode})</span>
                <span className="tabular-nums">− {formatINR(order.discountAmount)}</span>
              </div>
            )}
            {order.codCharge > 0 && (
              <div className="flex justify-between">
                <span className="text-[#75685A]">COD Charge</span>
                <span className="tabular-nums">+ {formatINR(order.codCharge)}</span>
              </div>
            )}
            <div className="flex justify-between font-semibold text-base pt-2 border-t border-[#B89A62]/25">
              <span>Total Payable</span>
              <span className="text-[#34291F] tabular-nums">
                {formatINR(order.totalAmount)}
              </span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="pt-4 flex flex-col sm:flex-row gap-3">
          <a
            href={buildWhatsAppUrl(config.contact.whatsapp, whatsappReceiptMessage)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 py-3.5 px-5 bg-[#34291F] text-[#F8F1E5] hover:bg-[#241C14] text-xs font-semibold tracking-[0.18em] uppercase rounded-md transition-colors inline-flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Confirm Order on WhatsApp</span>
          </a>

          <button
            type="button"
            onClick={() => navigate({ type: 'account', tab: 'orders' })}
            className="flex-1 py-3.5 px-5 border border-[#34291F]/30 text-[#34291F] hover:bg-[#F3E9D9] text-xs font-semibold tracking-[0.18em] uppercase rounded-md transition-colors cursor-pointer"
          >
            View My Orders
          </button>
        </div>
      </div>
    </div>
  );
};
