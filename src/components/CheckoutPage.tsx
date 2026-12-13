import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { toOptimizedImageUrl } from '../data/catalogue';
import {
  buildPrepaidWhatsAppOrderMessage,
  buildWhatsAppUrl,
  formatINR,
} from '../data/storefrontConfig';
import { createOrder } from '../services/storeService';
import type { CartItem, Order, PaymentMethod } from '../types';

interface CheckoutPageProps {
  buyNowItem?: CartItem;
}

interface VerifiedQuoteResponse {
  prepaidOnly: boolean;
  items: CartItem[];
  subtotal: number;
  discountCode: string | null;
  discountAmount: number;
  shippingCharge: number;
  codCharge: number;
  totalAmount: number;
  payableNow: number;
}

const FIXED_SHIPPING_CHARGE = 100;
const LAST_INITIATED_ORDER_KEY = 'anjali_jewels_last_prepaid_order_v1';

function generateOrderId(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `AJ-${y}${m}${d}-${rand}`;
}

function generateIdempotencyKey(): string {
  return `aj_prepaid_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}

function openExternalLinkSafely(url: string): boolean {
  try {
    if (!url.startsWith('https://wa.me/')) return false;
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    return true;
  } catch {
    return false;
  }
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({ buyNowItem }) => {
  const { user, signIn, cart, config, navigate, showToast } = useStore();

  // Strictly normalize every checkout line item to quantity = 1
  const items: CartItem[] = useMemo(() => {
    const raw = buyNowItem ? [buyNowItem] : cart;
    const seen = new Set<string>();
    const deduped: CartItem[] = [];
    for (const item of raw) {
      if (seen.has(item.productId)) continue;
      seen.add(item.productId);
      deduped.push({ ...item, quantity: 1 });
    }
    return deduped;
  }, [buyNowItem, cart]);

  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState(user?.email || '');
  const [houseFlat, setHouseFlat] = useState('');
  const [streetLocality, setStreetLocality] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');

  // Strictly PREPAID only (Cash on Delivery completely removed)
  const paymentMethod: PaymentMethod = 'online';
  const [discountInput, setDiscountInput] = useState('');
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [appliedPercent, setAppliedPercent] = useState<number>(0);
  const [discountMsg, setDiscountMsg] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Deduplication guards to prevent duplicate order creation on repeated clicks
  const initiatedSignatureRef = useRef<string | null>(null);
  const initiatedOrderRef = useRef<Order | null>(null);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.sellingPrice, 0),
    [items]
  );

  const shippingCharge = items.length > 0 ? FIXED_SHIPPING_CHARGE : 0;
  const discountAmount = Math.round((subtotal * appliedPercent) / 100);
  const totalOrderValue = Math.max(
    shippingCharge,
    subtotal - discountAmount + shippingCharge
  );

  const handleApplyDiscount = () => {
    const cleaned = discountInput.trim().toUpperCase();
    if (!cleaned) return;
    const match = config.discountCodes.find(
      (c) => c.active && c.code.trim().toUpperCase() === cleaned
    );
    if (!match) {
      setAppliedCode(null);
      setAppliedPercent(0);
      setDiscountMsg('Invalid or expired privilege code.');
      return;
    }
    setAppliedCode(match.code);
    setAppliedPercent(match.discountPercent);
    setDiscountMsg(
      `Code "${match.code}" applied — ${match.discountPercent}% courtesy saving!`
    );
    // Reset deduplication cache when order total changes
    initiatedSignatureRef.current = null;
    initiatedOrderRef.current = null;
  };

  const validateAddress = (): string | null => {
    if (!customerName.trim() || customerName.trim().length < 2) {
      return 'Please enter your full name.';
    }
    if (!/^[0-9+\-\s]{10,16}$/.test(mobile.trim())) {
      return 'Please enter a valid 10-digit Indian mobile number.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return 'Please enter a valid email address.';
    }
    if (!houseFlat.trim() || !streetLocality.trim()) {
      return 'Please complete your house/flat and street/locality address.';
    }
    if (!city.trim() || !stateName.trim()) {
      return 'Please enter your city and state.';
    }
    if (!/^[0-9]{6}$/.test(pinCode.trim())) {
      return 'Please enter a valid 6-digit Indian PIN code.';
    }
    return null;
  };

  const handlePlacePrepaidOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);

    if (items.length === 0) {
      setFormError('Your shopping bag is empty.');
      return;
    }

    const addressErr = validateAddress();
    if (addressErr) {
      setFormError(addressErr);
      return;
    }

    const businessWhatsApp = config.contact.whatsapp?.trim();
    if (!businessWhatsApp || businessWhatsApp.replace(/[^0-9]/g, '').length < 10) {
      setFormError(
        'Store order contact number is currently unavailable. Please contact ANJALI JEWELS directly.'
      );
      return;
    }

    setSubmitting(true);
    try {
      // 1. Verify authoritative product prices, max-quantity-1, discounts & fixed ₹100 shipping on the server
      const quoteRes = await fetch('/api/payments/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({
            productId: i.productId,
            quantity: 1,
          })),
          paymentMethod,
          discountCode: appliedCode || undefined,
        }),
      });

      const quoteData = (await quoteRes.json()) as VerifiedQuoteResponse & {
        error?: string;
      };
      if (!quoteRes.ok) {
        setFormError(
          quoteData.error || 'Could not verify your order details. Please try again.'
        );
        return;
      }

      // 2. Build payload signature to prevent duplicate order creation on repeated clicks
      const signature = JSON.stringify({
        items: quoteData.items.map((i) => `${i.productId}:${i.quantity}`),
        total: quoteData.totalAmount,
        discountCode: quoteData.discountCode || '',
        customerName: customerName.trim(),
        mobile: mobile.trim(),
        pinCode: pinCode.trim(),
        houseFlat: houseFlat.trim(),
        streetLocality: streetLocality.trim(),
      });

      let initiatedOrder: Order;
      if (
        initiatedSignatureRef.current === signature &&
        initiatedOrderRef.current
      ) {
        // Reuse existing order reference so duplicate orders are never created
        initiatedOrder = initiatedOrderRef.current;
      } else {
        const orderId = generateOrderId();
        const idempotencyKey = generateIdempotencyKey();

        const orderDraft: Omit<Order, 'createdAt' | 'updatedAt'> = {
          orderId,
          userId: user?.uid || 'guest',
          customerName: customerName.trim(),
          mobile: mobile.trim(),
          email: email.trim(),
          houseFlat: houseFlat.trim(),
          streetLocality: streetLocality.trim(),
          landmark: landmark.trim() || undefined,
          city: city.trim(),
          state: stateName.trim(),
          pinCode: pinCode.trim(),
          deliveryInstructions: deliveryInstructions.trim() || undefined,
          items: quoteData.items,
          subtotal: quoteData.subtotal,
          shippingCharge: quoteData.shippingCharge,
          codCharge: 0,
          discountCode: quoteData.discountCode || undefined,
          discountAmount: quoteData.discountAmount,
          totalAmount: quoteData.totalAmount,
          codAdvancePaid: 0,
          remainingCodAmount: 0,
          idempotencyKey,
          paymentGateway: 'prepaid_direct',
          paymentMethod: 'online',
          // CRITICAL: Never mark an order as paid before actual payment verification
          paymentStatus: 'pending',
          orderStatus: 'placed',
          cancellationRequested: false,
        };

        if (user && user.emailVerified) {
          initiatedOrder = await createOrder(orderDraft);
        } else {
          initiatedOrder = {
            ...orderDraft,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
        }

        initiatedSignatureRef.current = signature;
        initiatedOrderRef.current = initiatedOrder;

        // Preserve order details locally so they remain intact if the customer returns
        try {
          window.sessionStorage.setItem(
            LAST_INITIATED_ORDER_KEY,
            JSON.stringify(initiatedOrder)
          );
        } catch {
          // Non-critical storage fallback
        }
      }

      // 3. Build complete, URL-encoded WhatsApp order summary dynamically
      const message = buildPrepaidWhatsAppOrderMessage({
        orderId: initiatedOrder.orderId,
        customerName: initiatedOrder.customerName,
        mobile: initiatedOrder.mobile,
        houseFlat: initiatedOrder.houseFlat,
        streetLocality: initiatedOrder.streetLocality,
        landmark: initiatedOrder.landmark,
        city: initiatedOrder.city,
        state: initiatedOrder.state,
        pinCode: initiatedOrder.pinCode,
        deliveryInstructions: initiatedOrder.deliveryInstructions,
        items: initiatedOrder.items,
        subtotal: initiatedOrder.subtotal,
        discountCode: initiatedOrder.discountCode,
        discountAmount: initiatedOrder.discountAmount,
        shippingCharge: initiatedOrder.shippingCharge,
        totalAmount: initiatedOrder.totalAmount,
      });

      const whatsappUrl = buildWhatsAppUrl(businessWhatsApp, message);

      // 4. Open WhatsApp without clearing the shopping bag (cart preserved on return)
      const opened = openExternalLinkSafely(whatsappUrl);
      if (opened) {
        showToast(
          `Prepaid order ${initiatedOrder.orderId} initiated (Awaiting Payment).`
        );
      } else {
        showToast(
          'Use the button on the next screen to open WhatsApp and send your order.'
        );
      }

      // 5. Navigate to the order status page (shows Awaiting Payment + direct fallback link)
      navigate({ type: 'order-confirmation', order: initiatedOrder });
    } catch (error) {
      console.error('Prepaid order initiation failed:', error);
      setFormError(
        'Could not prepare your prepaid order right now. Please check your connection and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-serif text-3xl text-[#34291F] mb-3">
          No Items Ready for Checkout
        </h1>
        <button
          type="button"
          onClick={() => navigate({ type: 'home' })}
          className="px-6 py-3 btn-maroon text-xs uppercase tracking-[0.2em] rounded-md cursor-pointer"
        >
          Return to Boutique
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <button
        type="button"
        onClick={() => navigate({ type: 'cart' })}
        className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] uppercase text-[#75685A] hover:text-[#34291F] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Bag</span>
      </button>

      <div className="border-b border-[#B89A62]/35 pb-5 mb-8">
        <p className="text-[11px] font-semibold tracking-[0.26em] uppercase text-[#34291F] mb-1">
          SECURE BOUTIQUE CHECKOUT
        </p>
        <h1 className="font-serif text-[32px] sm:text-[42px] font-semibold text-[#34291F]">
          Delivery &amp; Payment Details
        </h1>
      </div>

      <form
        onSubmit={handlePlacePrepaidOrder}
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
      >
        {/* Left: Shipping & Payment Form */}
        <div className="lg:col-span-7 space-y-6">
          {/* Customer & Delivery Address */}
          <section className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#B89A62]/25 pb-3">
              <h2 className="font-serif text-2xl font-semibold text-[#34291F]">
                1. Delivery Details
              </h2>
              {!user && (
                <button
                  type="button"
                  onClick={() => void signIn()}
                  className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5E1928] hover:underline cursor-pointer"
                >
                  Sign In to Save History
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#34291F]">
                  Full Name *
                </span>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#F3E9D9] border border-[#B89A62]/45 text-sm text-[#34291F] focus:outline-none focus:border-[#34291F]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#34291F]">
                  Mobile Number *
                </span>
                <input
                  type="tel"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#F3E9D9] border border-[#B89A62]/45 text-sm text-[#34291F] focus:outline-none focus:border-[#34291F]"
                />
              </label>

              <label className="block space-y-1.5 sm:col-span-2">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#34291F]">
                  Email Address *
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#F3E9D9] border border-[#B89A62]/45 text-sm text-[#34291F] focus:outline-none focus:border-[#34291F]"
                />
              </label>

              <label className="block space-y-1.5 sm:col-span-2">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#34291F]">
                  House / Flat / Building *
                </span>
                <input
                  type="text"
                  required
                  value={houseFlat}
                  onChange={(e) => setHouseFlat(e.target.value)}
                  placeholder="Flat 402, Heritage Residency"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#F3E9D9] border border-[#B89A62]/45 text-sm text-[#34291F] focus:outline-none focus:border-[#34291F]"
                />
              </label>

              <label className="block space-y-1.5 sm:col-span-2">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#34291F]">
                  Street / Locality *
                </span>
                <input
                  type="text"
                  required
                  value={streetLocality}
                  onChange={(e) => setStreetLocality(e.target.value)}
                  placeholder="Block C, Janakpuri"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#F3E9D9] border border-[#B89A62]/45 text-sm text-[#34291F] focus:outline-none focus:border-[#34291F]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#34291F]">
                  Landmark (Optional)
                </span>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="Near Metro Station"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#F3E9D9] border border-[#B89A62]/45 text-sm text-[#34291F] focus:outline-none focus:border-[#34291F]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#34291F]">
                  PIN Code *
                </span>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={pinCode}
                  onChange={(e) =>
                    setPinCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))
                  }
                  placeholder="110058"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#F3E9D9] border border-[#B89A62]/45 text-sm text-[#34291F] tabular-nums focus:outline-none focus:border-[#34291F]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#34291F]">
                  City *
                </span>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="New Delhi"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#F3E9D9] border border-[#B89A62]/45 text-sm text-[#34291F] focus:outline-none focus:border-[#34291F]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#34291F]">
                  State *
                </span>
                <input
                  type="text"
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="Delhi"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#F3E9D9] border border-[#B89A62]/45 text-sm text-[#34291F] focus:outline-none focus:border-[#34291F]"
                />
              </label>

              <label className="block space-y-1.5 sm:col-span-2">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#34291F]">
                  Delivery Instructions (Optional)
                </span>
                <textarea
                  rows={2}
                  value={deliveryInstructions}
                  onChange={(e) => setDeliveryInstructions(e.target.value)}
                  placeholder="e.g., Wedding date note or call before delivery"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#F3E9D9] border border-[#B89A62]/45 text-sm text-[#34291F] focus:outline-none focus:border-[#34291F]"
                />
              </label>
            </div>
          </section>

          {/* Payment Method — Strictly PREPAID Only */}
          <section className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-2xl p-6 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#34291F] border-b border-[#B89A62]/25 pb-3">
              2. Payment Method
            </h2>

            <div className="flex items-start gap-3.5 p-4 rounded-xl border-2 bg-[#F3E9D9] border-[#5E1928]">
              <CheckCircle2 className="w-5 h-5 text-[#5E1928] shrink-0 mt-0.5" />
              <div className="flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[#34291F]" />
                    <span className="font-bold text-sm tracking-[0.12em] uppercase text-[#1E120B]">
                      PREPAID
                    </span>
                  </div>
                  <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#5E1928] tabular-nums">
                    {formatINR(totalOrderValue)}
                  </span>
                </div>
                <p className="text-xs text-[#4A3326] mt-1.5 leading-relaxed">
                  All ANJALI JEWELS orders are strictly <strong>PREPAID</strong>.
                  Includes Product Subtotal and fixed ₹100 insured shipping once
                  per order.
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Right: Complete Transparent Order Summary */}
        <aside className="lg:col-span-5 bg-[#F8F1E5] border border-[#B89A62]/45 rounded-2xl p-6 space-y-5 lg:sticky lg:top-24">
          <h2 className="font-serif text-2xl font-semibold text-[#34291F] border-b border-[#B89A62]/30 pb-3">
            Order Summary
          </h2>

          {/* Line Items */}
          <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
            {items.map((item) => (
              <div
                key={item.productId}
                className="flex items-center gap-3 text-sm"
              >
                <img
                  src={toOptimizedImageUrl(item.imageUrl)}
                  alt={item.name}
                  loading="lazy"
                  decoding="async"
                  className="w-12 h-14 rounded object-cover bg-[#F0E1D4] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-serif text-base font-semibold text-[#34291F] truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-[#75685A] tabular-nums">
                    Qty: 1 (Max 1 piece) · {formatINR(item.sellingPrice)}
                  </p>
                </div>
                <p className="font-semibold text-[#34291F] tabular-nums">
                  {formatINR(item.sellingPrice)}
                </p>
              </div>
            ))}
          </div>

          {/* Discount Code Box */}
          <div className="pt-3 border-t border-[#B89A62]/30 space-y-2">
            <label className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#75685A] flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-[#34291F]" />
              <span>Boutique Privilege Code</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                placeholder="Enter AJ ROYAL"
                className="flex-1 px-3 py-2 rounded-md bg-[#F3E9D9] border border-[#B89A62]/45 text-xs uppercase tracking-[0.12em] text-[#34291F] focus:outline-none focus:border-[#34291F]"
              />
              <button
                type="button"
                onClick={handleApplyDiscount}
                className="px-4 py-2 bg-[#34291F] text-[#F8F1E5] hover:bg-[#241C14] text-xs font-semibold uppercase tracking-[0.16em] rounded-md transition-colors cursor-pointer"
              >
                Apply
              </button>
            </div>
            {discountMsg && (
              <p
                className={`text-xs ${
                  appliedCode ? 'text-[#2D6A4F] font-medium' : 'text-[#8B1E24]'
                }`}
              >
                {discountMsg}
              </p>
            )}
          </div>

          {/* Complete Itemized Totals */}
          <div className="space-y-2 text-sm border-y border-[#B89A62]/30 py-4">
            <div className="flex justify-between text-[#34291F]/85">
              <span>Product Subtotal</span>
              <span className="tabular-nums font-medium">
                {formatINR(subtotal)}
              </span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-[#2D6A4F]">
                <span>Privilege Discount ({appliedCode})</span>
                <span className="tabular-nums font-medium">
                  - {formatINR(discountAmount)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-[#34291F]/85">
              <span>Shipping Charges (Fixed once per order)</span>
              <span className="font-semibold text-[#34291F] tabular-nums">
                + {formatINR(shippingCharge)}
              </span>
            </div>
            <div className="flex justify-between text-[#34291F]/85">
              <span>Order Type</span>
              <span className="font-bold tracking-[0.08em] uppercase text-[#5E1928]">
                PREPAID
              </span>
            </div>
            <div className="flex justify-between pt-2.5 border-t border-[#B89A62]/30 text-base font-bold text-[#1E120B]">
              <span>Final Order Amount</span>
              <span className="tabular-nums">{formatINR(totalOrderValue)}</span>
            </div>
          </div>

          {formError && (
            <div className="p-3 rounded-lg bg-[#8B1E24]/10 border border-[#8B1E24]/30 text-xs text-[#8B1E24] font-medium flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-4 px-6 btn-maroon disabled:opacity-60 text-xs font-bold tracking-[0.2em] uppercase rounded-lg cursor-pointer"
          >
            {submitting
              ? 'Preparing Prepaid Order...'
              : `Place Prepaid Order · ${formatINR(totalOrderValue)}`}
          </button>

          <p className="text-[11px] text-[#75685A] flex items-center justify-center gap-1.5 text-center">
            <ShieldCheck className="w-3.5 h-3.5 text-[#34291F] shrink-0" />
            <span>
              Verified catalogue pricing · Fixed ₹100 shipping · Prepaid order confirmation
            </span>
          </p>
        </aside>
      </form>
    </div>
  );
};
