import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Lock,
  ShieldCheck,
  Tag,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { toOptimizedImageUrl } from '../data/catalogue';
import { formatINR } from '../data/storefrontConfig';
import { createOrder } from '../services/storeService';
import type { CartItem, PaymentMethod } from '../types';

interface CheckoutPageProps {
  buyNowItem?: CartItem;
}

interface VerifiedPaymentSession {
  sessionId: string;
  idempotencyKey: string;
  gatewayMode: 'razorpay' | 'anjali_gateway';
  paymentMethod: PaymentMethod;
  subtotal: number;
  discountCode: string | null;
  discountAmount: number;
  shippingCharge: number;
  codCharge: number;
  totalAmount: number;
  payableNow: number;
  codAdvancePaid: number;
  remainingCodAmount: number;
  items: CartItem[];
}

const FIXED_SHIPPING_CHARGE = 100;
const COD_ADVANCE_REQUIRED = 100;

function generateOrderId(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `AJ-${y}${m}${d}-${rand}`;
}

function generateIdempotencyKey(): string {
  return `aj_idem_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({ buyNowItem }) => {
  const { user, signIn, cart, config, clearCart, navigate, showToast } =
    useStore();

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

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('online');
  const [discountInput, setDiscountInput] = useState('');
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [appliedPercent, setAppliedPercent] = useState<number>(0);
  const [discountMsg, setDiscountMsg] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Payment Gateway Verification Modal State
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    generateIdempotencyKey()
  );
  const [activeSession, setActiveSession] =
    useState<VerifiedPaymentSession | null>(null);
  const [selectedInstrument, setSelectedInstrument] = useState<
    'UPI' | 'CARD' | 'NETBANKING'
  >('UPI');
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [gatewayError, setGatewayError] = useState<string | null>(null);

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
  const codAdvancePaid =
    paymentMethod === 'cod'
      ? Math.min(COD_ADVANCE_REQUIRED, totalOrderValue)
      : 0;
  const remainingCodBalance =
    paymentMethod === 'cod'
      ? Math.max(0, totalOrderValue - codAdvancePaid)
      : 0;
  const payableNow =
    paymentMethod === 'cod' ? codAdvancePaid : totalOrderValue;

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
    // Refresh idempotency key when order total changes
    setIdempotencyKey(generateIdempotencyKey());
  };

  const handlePaymentMethodChange = (next: PaymentMethod) => {
    setPaymentMethod(next);
    setActiveSession(null);
    setGatewayError(null);
    setIdempotencyKey(generateIdempotencyKey());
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

  const handleInitiatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setGatewayError(null);

    if (items.length === 0) {
      setFormError('Your shopping bag is empty.');
      return;
    }

    const addressErr = validateAddress();
    if (addressErr) {
      setFormError(addressErr);
      return;
    }

    let activeUser = user;
    if (!activeUser || !activeUser.emailVerified) {
      activeUser = await signIn();
      if (!activeUser || !activeUser.emailVerified) {
        setFormError(
          'Please sign in with your verified Google account to verify payment and save your order.'
        );
        return;
      }
      if (!customerName.trim() && activeUser.displayName) {
        setCustomerName(activeUser.displayName);
      }
      if (!email.trim() && activeUser.email) {
        setEmail(activeUser.email);
      }
    }

    setSubmitting(true);
    try {
      const idToken = await activeUser.getIdToken();
      const res = await fetch('/api/payments/create-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          items: items.map((i) => ({
            productId: i.productId,
            quantity: 1,
          })),
          paymentMethod,
          discountCode: appliedCode || undefined,
          idempotencyKey,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Could not initialize payment session.');
        return;
      }

      setActiveSession(data as VerifiedPaymentSession);
    } catch {
      setFormError('Network error while connecting to the payment server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteGatewayVerification = async (
    outcome: 'success' | 'failed'
  ) => {
    if (!activeSession || !user || verifyingPayment) return;
    setVerifyingPayment(true);
    setGatewayError(null);

    try {
      const idToken = await user.getIdToken();
      const verifyRes = await fetch('/api/payments/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          sessionId: activeSession.sessionId,
          idempotencyKey: activeSession.idempotencyKey,
          outcome,
          paymentInstrument: selectedInstrument,
        }),
      });

      const verifyData = await verifyRes.json();

      if (!verifyRes.ok || !verifyData.verified) {
        setGatewayError(
          verifyData.error ||
            'Payment was not completed. Your order was not confirmed.'
        );
        // Generate fresh idempotency key for clean retry after failed payment
        setIdempotencyKey(generateIdempotencyKey());
        return;
      }

      // Payment verified server-side — now create confirmed order with authoritative totals
      const orderId = generateOrderId();
      const created = await createOrder({
        orderId,
        userId: user.uid,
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
        items: verifyData.items,
        subtotal: verifyData.subtotal,
        shippingCharge: verifyData.shippingCharge,
        codCharge: verifyData.codCharge,
        discountCode: verifyData.discountCode || undefined,
        discountAmount: verifyData.discountAmount,
        totalAmount: verifyData.totalAmount,
        codAdvancePaid: verifyData.codAdvancePaid,
        remainingCodAmount: verifyData.remainingCodAmount,
        transactionId: verifyData.transactionId,
        idempotencyKey: verifyData.idempotencyKey,
        paymentGateway: verifyData.paymentGateway,
        paymentMethod,
        paymentStatus: verifyData.paymentStatus,
        orderStatus: 'placed',
        cancellationRequested: false,
      });

      if (!buyNowItem) {
        clearCart();
      }
      setActiveSession(null);
      showToast(
        paymentMethod === 'cod'
          ? `₹100 COD Advance verified! Order ${created.orderId} confirmed.`
          : `Payment verified! Order ${created.orderId} confirmed.`
      );
      navigate({ type: 'order-confirmation', order: created });
    } catch (error) {
      console.error('Order confirmation failed after verification:', error);
      setGatewayError(
        'Could not save your order confirmation. Please retry or contact ANJALI JEWELS support.'
      );
    } finally {
      setVerifyingPayment(false);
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
          className="px-6 py-3 bg-[#34291F] text-[#F8F1E5] text-xs uppercase tracking-[0.2em] rounded-md cursor-pointer"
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
        onSubmit={handleInitiatePayment}
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
      >
        {/* Left: Shipping & Payment Form */}
        <div className="lg:col-span-7 space-y-6">
          {/* Customer & Delivery Address */}
          <section className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#B89A62]/25 pb-3">
              <h2 className="font-serif text-2xl font-semibold text-[#34291F]">
                1. Shipping Address
              </h2>
              {!user && (
                <button
                  type="button"
                  onClick={() => void signIn()}
                  className="text-xs font-semibold uppercase tracking-[0.14em] text-[#34291F] hover:underline cursor-pointer"
                >
                  Sign In with Google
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

          {/* Payment Method */}
          <section className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-2xl p-6 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#34291F] border-b border-[#B89A62]/25 pb-3">
              2. Payment Method
            </h2>

            <div className="space-y-3">
              <label
                className={`flex items-start gap-3.5 p-4 rounded-xl border cursor-pointer transition-colors ${
                  paymentMethod === 'online'
                    ? 'bg-[#F3E9D9] border-[#34291F]'
                    : 'bg-[#F3E9D9]/50 border-[#B89A62]/40 hover:border-[#B89A62]'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'online'}
                  onChange={() => handlePaymentMethodChange('online')}
                  className="mt-1 accent-[#34291F]"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-semibold text-sm text-[#34291F]">
                      <CreditCard className="w-4 h-4 text-[#34291F]" />
                      <span>Full Online Payment (UPI / Card / NetBanking)</span>
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#34291F] tabular-nums">
                      Pay {formatINR(totalOrderValue)}
                    </span>
                  </div>
                  <p className="text-xs text-[#75685A] mt-1 leading-relaxed">
                    Pay your complete order total (Product Subtotal + ₹100 Fixed Shipping) online securely. Remaining COD balance: ₹0.
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-3.5 p-4 rounded-xl border cursor-pointer transition-colors ${
                  paymentMethod === 'cod'
                    ? 'bg-[#F3E9D9] border-[#34291F]'
                    : 'bg-[#F3E9D9]/50 border-[#B89A62]/40 hover:border-[#B89A62]'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'cod'}
                  onChange={() => handlePaymentMethodChange('cod')}
                  className="mt-1 accent-[#34291F]"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-semibold text-sm text-[#34291F]">
                      <Truck className="w-4 h-4 text-[#34291F]" />
                      <span>Cash on Delivery (COD — ₹100 Advance Online)</span>
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#34291F] tabular-nums">
                      Pay ₹100 Now
                    </span>
                  </div>
                  <p className="text-xs text-[#75685A] mt-1 leading-relaxed">
                    Pay <strong>₹100 Advance Online</strong> to confirm dispatch. This ₹100 is deducted from your total order value (no extra COD fee). Remaining{' '}
                    <strong className="text-[#34291F] tabular-nums">
                      {formatINR(remainingCodBalance)}
                    </strong>{' '}
                    is payable at delivery.
                  </p>
                </div>
              </label>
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
              <span className="tabular-nums font-medium">{formatINR(subtotal)}</span>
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
              <span>Fixed Shipping Charges (Once per order)</span>
              <span className="font-semibold text-[#34291F] tabular-nums">
                + {formatINR(shippingCharge)}
              </span>
            </div>
            <div className="flex justify-between text-[#34291F]/85">
              <span>Selected Payment Method</span>
              <span className="font-semibold text-[#34291F]">
                {paymentMethod === 'cod'
                  ? 'Cash on Delivery (COD)'
                  : 'Online Payment'}
              </span>
            </div>
            <div className="flex justify-between pt-2.5 border-t border-[#B89A62]/30 text-base font-semibold text-[#34291F]">
              <span>Total Order Value</span>
              <span className="tabular-nums">{formatINR(totalOrderValue)}</span>
            </div>

            {paymentMethod === 'cod' ? (
              <div className="mt-2.5 p-3 rounded-lg bg-[#F3E9D9] border border-[#B89A62]/50 space-y-1.5 text-xs">
                <div className="flex justify-between font-semibold text-[#34291F]">
                  <span>COD Advance Payable Now (Online)</span>
                  <span className="tabular-nums">{formatINR(codAdvancePaid)}</span>
                </div>
                <div className="flex justify-between text-[#34291F]/90">
                  <span>Remaining COD Balance (Pay at Delivery)</span>
                  <span className="font-semibold tabular-nums">
                    {formatINR(remainingCodBalance)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="mt-2.5 p-3 rounded-lg bg-[#F3E9D9] border border-[#B89A62]/50 space-y-1 text-xs">
                <div className="flex justify-between font-semibold text-[#34291F]">
                  <span>Payable Online Now</span>
                  <span className="tabular-nums">{formatINR(payableNow)}</span>
                </div>
                <div className="flex justify-between text-[#75685A]">
                  <span>Remaining COD Balance</span>
                  <span className="tabular-nums">₹0</span>
                </div>
              </div>
            )}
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
            className="w-full py-3.5 px-6 bg-[#34291F] text-[#F8F1E5] hover:bg-[#241C14] disabled:opacity-60 text-xs font-semibold tracking-[0.2em] uppercase rounded-md transition-colors cursor-pointer"
          >
            {submitting
              ? 'Initializing Secure Payment...'
              : paymentMethod === 'cod'
                ? `Pay ₹100 COD Advance Online`
                : `Pay ${formatINR(payableNow)} Online`}
          </button>

          <p className="text-[11px] text-[#75685A] flex items-center justify-center gap-1.5 text-center">
            <ShieldCheck className="w-3.5 h-3.5 text-[#34291F] shrink-0" />
            <span>
              Server-verified totals · Order confirms only after payment succeeds
            </span>
          </p>
        </aside>
      </form>

      {/* Server-Verified Payment Gateway Modal */}
      {activeSession && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="anjali-payment-modal-title"
        >
          <div className="w-full max-w-md bg-[#F8F1E5] border border-[#B89A62]/60 rounded-2xl shadow-2xl overflow-hidden">
            <div className="bg-[#34291F] text-[#F8F1E5] px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Lock className="w-4 h-4 text-[#D9BC84]" />
                <div>
                  <p className="text-[10px] uppercase tracking-[0.22em] text-[#D9BC84]">
                    ANJALI JEWELS SECURE GATEWAY
                  </p>
                  <h3
                    id="anjali-payment-modal-title"
                    className="font-serif text-lg font-semibold"
                  >
                    {activeSession.paymentMethod === 'cod'
                      ? 'Pay ₹100 COD Advance Online'
                      : 'Complete Full Online Payment'}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                disabled={verifyingPayment}
                onClick={() => setActiveSession(null)}
                aria-label="Close payment window"
                className="p-1 text-[#F8F1E5]/75 hover:text-[#F8F1E5] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Server-Verified Breakdown */}
              <div className="rounded-xl bg-[#F3E9D9] border border-[#B89A62]/45 p-4 space-y-2 text-xs">
                <div className="flex justify-between text-[#34291F]/80">
                  <span>Product Subtotal</span>
                  <span className="tabular-nums font-medium">
                    {formatINR(activeSession.subtotal)}
                  </span>
                </div>
                {activeSession.discountAmount > 0 && (
                  <div className="flex justify-between text-[#2D6A4F]">
                    <span>Discount ({activeSession.discountCode})</span>
                    <span className="tabular-nums font-medium">
                      - {formatINR(activeSession.discountAmount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-[#34291F]/80">
                  <span>Fixed Shipping Charges</span>
                  <span className="tabular-nums font-medium">
                    + {formatINR(activeSession.shippingCharge)}
                  </span>
                </div>
                <div className="flex justify-between font-semibold text-[#34291F] pt-1.5 border-t border-[#B89A62]/30">
                  <span>Total Order Value</span>
                  <span className="tabular-nums">
                    {formatINR(activeSession.totalAmount)}
                  </span>
                </div>
                {activeSession.paymentMethod === 'cod' && (
                  <div className="flex justify-between text-[#75685A]">
                    <span>Remaining COD Balance at Delivery</span>
                    <span className="tabular-nums font-semibold text-[#34291F]">
                      {formatINR(activeSession.remainingCodAmount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-center pt-2 border-t border-[#B89A62]/40 text-sm font-bold text-[#34291F]">
                  <span>
                    {activeSession.paymentMethod === 'cod'
                      ? 'Advance Payable Now'
                      : 'Amount Payable Now'}
                  </span>
                  <span className="text-lg tabular-nums">
                    {formatINR(activeSession.payableNow)}
                  </span>
                </div>
              </div>

              {/* Payment Instrument Selector */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#75685A]">
                  Select Payment Option
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(['UPI', 'CARD', 'NETBANKING'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setSelectedInstrument(mode)}
                      className={`py-2.5 px-2 rounded-md border text-[11px] font-semibold tracking-[0.12em] uppercase cursor-pointer transition-colors ${
                        selectedInstrument === mode
                          ? 'bg-[#34291F] text-[#F8F1E5] border-[#34291F]'
                          : 'bg-[#F3E9D9] text-[#34291F] border-[#B89A62]/45 hover:border-[#34291F]'
                      }`}
                    >
                      {mode === 'NETBANKING' ? 'NetBank' : mode}
                    </button>
                  ))}
                </div>
              </div>

              {gatewayError && (
                <div className="p-3 rounded-lg bg-[#8B1E24]/10 border border-[#8B1E24]/35 text-xs text-[#8B1E24] font-medium flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{gatewayError}</span>
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={verifyingPayment}
                  onClick={() => void handleCompleteGatewayVerification('success')}
                  className="w-full py-3.5 px-5 bg-[#34291F] text-[#F8F1E5] hover:bg-[#241C14] disabled:opacity-60 text-xs font-semibold tracking-[0.18em] uppercase rounded-md inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {verifyingPayment
                      ? 'Verifying with Server...'
                      : `Authorize & Pay ${formatINR(activeSession.payableNow)}`}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={verifyingPayment}
                  onClick={() => void handleCompleteGatewayVerification('failed')}
                  className="w-full py-2.5 px-4 border border-[#8B1E24]/40 text-[#8B1E24] hover:bg-[#8B1E24]/5 text-[11px] font-semibold tracking-[0.14em] uppercase rounded-md cursor-pointer"
                >
                  Cancel / Simulate Payment Failure
                </button>
              </div>

              <p className="text-[10px] text-[#75685A] text-center">
                Session {activeSession.sessionId} · Protected against duplicate charges
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
