import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Lock,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../data/storefrontConfig';
import { createOrder } from '../services/storeService';
import type { CartItem, PaymentMethod } from '../types';

interface CheckoutPageProps {
  buyNowItem?: CartItem;
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({ buyNowItem }) => {
  const {
    cart,
    config,
    user,
    signIn,
    clearCart,
    navigate,
    showToast,
  } = useStore();

  const items: CartItem[] = useMemo(
    () => (buyNowItem ? [buyNowItem] : cart),
    [buyNowItem, cart]
  );

  const [fullName, setFullName] = useState(user?.displayName || '');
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
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    percent: number;
  } | null>(null);
  const [promoError, setPromoError] = useState('');

  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.sellingPrice * item.quantity, 0),
    [items]
  );

  const shippingCharge = 0; // Complimentary insured shipping across India
  const codCharge = paymentMethod === 'cod' ? 100 : 0;
  const discountAmount = appliedPromo
    ? Math.round((subtotal * appliedPromo.percent) / 100)
    : 0;
  const totalAmount = Math.max(0, subtotal - discountAmount + shippingCharge + codCharge);

  const handleApplyPromo = () => {
    setPromoError('');
    const normalized = promoInput.trim().toUpperCase();
    if (!normalized) return;

    const match = config.discountCodes.find(
      (c) => c.active && c.code.trim().toUpperCase() === normalized
    );
    if (!match) {
      setAppliedPromo(null);
      setPromoError('This privilege code is not active or valid in our store.');
      return;
    }

    setAppliedPromo({ code: match.code, percent: match.discountPercent });
    showToast(`Applied ${match.code} (${match.discountPercent}% privilege discount)`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (items.length === 0) {
      setFormError('Your shopping bag is empty.');
      return;
    }

    const activeUser = user ?? (await signIn());
    if (!activeUser || !activeUser.emailVerified) {
      setFormError('Please sign in with a verified Google account so we can securely save and track your order.');
      return;
    }

    const cleanMobile = mobile.replace(/[^0-9]/g, '');
    if (!/^[6-9][0-9]{9}$/.test(cleanMobile) && !/^91[6-9][0-9]{9}$/.test(cleanMobile)) {
      setFormError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    const cleanPin = pinCode.trim();
    if (!/^[0-9]{6}$/.test(cleanPin)) {
      setFormError('Please enter a valid 6-digit Indian PIN code.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const randomPart = Math.random().toString(36).slice(2, 6).toUpperCase();
      const orderId = `AJ-${datePart}-${randomPart}`;

      const savedOrder = await createOrder({
        orderId,
        userId: activeUser.uid,
        customerName: fullName.trim(),
        mobile: cleanMobile.length === 10 ? `+91 ${cleanMobile}` : `+${cleanMobile}`,
        email: email.trim(),
        houseFlat: houseFlat.trim(),
        streetLocality: streetLocality.trim(),
        landmark: landmark.trim() || undefined,
        city: city.trim(),
        state: stateName.trim(),
        pinCode: cleanPin,
        deliveryInstructions: deliveryInstructions.trim() || undefined,
        items,
        subtotal,
        shippingCharge,
        codCharge,
        discountCode: appliedPromo?.code,
        discountAmount,
        totalAmount,
        paymentMethod,
        paymentStatus: paymentMethod === 'cod' ? 'cod_due' : 'pending',
        orderStatus: 'placed',
        cancellationRequested: false,
      });

      if (!buyNowItem) {
        clearCart();
      }
      showToast(`Order ${savedOrder.orderId} saved successfully`);
      navigate({ type: 'order-confirmation', order: savedOrder });
    } catch {
      setFormError(
        'We could not save your order to the boutique database right now. Your order has NOT been placed — please check your connection and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="font-serif text-3xl text-[#34291F] mb-3">
          No Pieces Selected for Checkout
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <button
        type="button"
        onClick={() => navigate({ type: 'cart' })}
        className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] uppercase text-[#75685A] hover:text-[#34291F] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Shopping Bag</span>
      </button>

      <div className="border-b border-[#B89A62]/35 pb-5 mb-8">
        <p className="text-[11px] font-semibold tracking-[0.26em] uppercase text-[#34291F] mb-1">
          SECURE BOUTIQUE CHECKOUT
        </p>
        <h1 className="font-serif text-[32px] sm:text-[42px] font-semibold text-[#34291F]">
          Delivery &amp; Payment Details
        </h1>
      </div>

      {!user && (
        <div className="mb-8 p-5 rounded-xl bg-[#F8F1E5] border border-[#B89A62]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-[#34291F] mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold text-sm text-[#34291F]">
                Sign in with Google for Verified Order Tracking
              </p>
              <p className="text-xs text-[#75685A] mt-0.5">
                Your contact and delivery details are stored privately under your verified account so you can track orders anytime.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={async () => {
              const signed = await signIn();
              if (signed) {
                if (!fullName && signed.displayName) setFullName(signed.displayName);
                if (!email && signed.email) setEmail(signed.email);
              }
            }}
            className="px-5 py-2.5 bg-[#34291F] text-[#F8F1E5] text-xs font-semibold tracking-[0.18em] uppercase rounded-md hover:bg-[#241C14] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign In with Google
          </button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
      >
        {/* Customer Shipping Form */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-2xl p-6 sm:p-8 space-y-5">
            <h2 className="font-serif text-2xl font-semibold text-[#34291F]">
              1. Customer &amp; Shipping Information
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#75685A] mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Recipient full name"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#F3E9D9]/65 border border-[#B89A62]/45 text-sm text-[#34291F] focus:outline-none focus:border-[#34291F]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#75685A] mb-1.5">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#F3E9D9]/65 border border-[#B89A62]/45 text-sm text-[#34291F] focus:outline-none focus:border-[#34291F]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#75685A] mb-1.5">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#F3E9D9]/65 border border-[#B89A62]/45 text-sm text-[#34291F] focus:outline-none focus:border-[#34291F]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#75685A] mb-1.5">
                  House / Flat Number *
                </label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={houseFlat}
                  onChange={(e) => setHouseFlat(e.target.value)}
                  placeholder="Flat, House no., Building"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#F3E9D9]/65 border border-[#B89A62]/45 text-sm text-[#34291F] focus:outline-none focus:border-[#34291F]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#75685A] mb-1.5">
                  Street / Locality *
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={streetLocality}
                  onChange={(e) => setStreetLocality(e.target.value)}
                  placeholder="Street, Area, Colony"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#F3E9D9]/65 border border-[#B89A62]/45 text-sm text-[#34291F] focus:outline-none focus:border-[#34291F]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#75685A] mb-1.5">
                  Landmark (Optional)
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="Nearby landmark for smooth delivery"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#F3E9D9]/65 border border-[#B89A62]/45 text-sm text-[#34291F] focus:outline-none focus:border-[#34291F]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#75685A] mb-1.5">
                  City *
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#F3E9D9]/65 border border-[#B89A62]/45 text-sm text-[#34291F] focus:outline-none focus:border-[#34291F]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#75685A] mb-1.5">
                  State *
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="State"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#F3E9D9]/65 border border-[#B89A62]/45 text-sm text-[#34291F] focus:outline-none focus:border-[#34291F]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#75685A] mb-1.5">
                  PIN Code *
                </label>
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  maxLength={6}
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="6-digit PIN"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#F3E9D9]/65 border border-[#B89A62]/45 text-sm text-[#34291F] tabular-nums focus:outline-none focus:border-[#34291F]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#75685A] mb-1.5">
                  Delivery Instructions (Optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={deliveryInstructions}
                  onChange={(e) => setDeliveryInstructions(e.target.value)}
                  placeholder="Preferred timing, wedding date note, or gift instructions"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#F3E9D9]/65 border border-[#B89A62]/45 text-sm text-[#34291F] focus:outline-none focus:border-[#34291F]"
                />
              </div>
            </div>
          </div>

          {/* Payment Method */}
          <div className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-2xl p-6 sm:p-8 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#34291F]">
              2. Payment Method
            </h2>

            <div className="space-y-3">
              <label
                className={`flex items-start gap-3.5 p-4 rounded-xl border cursor-pointer transition-colors ${
                  paymentMethod === 'online'
                    ? 'bg-[#F3E9D9] border-[#34291F]'
                    : 'border-[#B89A62]/35 hover:border-[#34291F]/60'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="online"
                  checked={paymentMethod === 'online'}
                  onChange={() => setPaymentMethod('online')}
                  className="mt-1 accent-[#34291F]"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-[#34291F]">
                      Online Payment (UPI / Bank Transfer)
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#34291F]">
                      No COD Fee
                    </span>
                  </div>
                  <p className="text-xs text-[#75685A] mt-1 leading-relaxed">
                    Zero COD handling charge. Once your order is saved, ANJALI JEWELS will share the verified UPI / payment link directly on WhatsApp and email before dispatch.
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-3.5 p-4 rounded-xl border cursor-pointer transition-colors ${
                  paymentMethod === 'cod'
                    ? 'bg-[#F3E9D9] border-[#34291F]'
                    : 'border-[#B89A62]/35 hover:border-[#34291F]/60'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="cod"
                  checked={paymentMethod === 'cod'}
                  onChange={() => setPaymentMethod('cod')}
                  className="mt-1 accent-[#34291F]"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-[#34291F]">
                      Cash on Delivery (COD)
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#34291F] tabular-nums">
                      + ₹100 COD Fee
                    </span>
                  </div>
                  <p className="text-xs text-[#75685A] mt-1 leading-relaxed">
                    Pay in cash at delivery. A separate ₹100 Cash on Delivery handling charge is added transparently to your payable total.
                  </p>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Sticky Order Summary */}
        <aside className="lg:col-span-5 bg-[#F8F1E5] border border-[#B89A62]/45 rounded-2xl p-6 sm:p-7 space-y-5 lg:sticky lg:top-24">
          <h2 className="font-serif text-2xl font-semibold text-[#34291F]">
            Order Summary
          </h2>

          <div className="divide-y divide-[#B89A62]/25 max-h-72 overflow-y-auto pr-1">
            {items.map((item) => (
              <div key={item.productId} className="py-3 flex items-center gap-3.5">
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="w-14 h-16 rounded-md object-cover shrink-0 bg-[#E2D1BC]"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-serif text-[17px] font-semibold text-[#34291F] truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-[#75685A] tabular-nums">
                    Qty {item.quantity} × {formatINR(item.sellingPrice)}
                  </p>
                </div>
                <span className="text-sm font-semibold text-[#34291F] tabular-nums shrink-0">
                  {formatINR(item.sellingPrice * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          {/* Privilege Code Box */}
          <div className="pt-3 border-t border-[#B89A62]/25">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#75685A] mb-2">
              Privilege Discount Code
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="w-4 h-4 text-[#34291F] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder="Enter code (e.g., AJ ROYAL)"
                  className="w-full pl-9 pr-3 py-2.5 rounded-md bg-[#F3E9D9]/75 border border-[#B89A62]/45 text-xs uppercase tracking-[0.14em] text-[#34291F] focus:outline-none focus:border-[#34291F]"
                />
              </div>
              <button
                type="button"
                onClick={handleApplyPromo}
                className="btn-dusty-rose px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] rounded-[6px] cursor-pointer"
              >
                Apply
              </button>
            </div>
            {appliedPromo && (
              <p className="mt-2 text-xs text-[#34291F] font-medium flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" />
                <span>
                  {appliedPromo.code} applied ({appliedPromo.percent}% off)
                </span>
              </p>
            )}
            {promoError && <p className="mt-2 text-xs text-[#34291F]">{promoError}</p>}
          </div>

          {/* Transparent Breakdown */}
          <div className="space-y-2.5 text-sm border-t border-[#B89A62]/25 pt-4">
            <div className="flex justify-between">
              <span className="text-[#75685A]">Subtotal</span>
              <span className="font-medium tabular-nums">{formatINR(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#75685A]">Insured Pan-India Shipping</span>
              <span className="font-medium text-[#34291F]">Complimentary</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-[#34291F]">
                <span>Privilege Discount ({appliedPromo?.code})</span>
                <span className="font-semibold tabular-nums">
                  − {formatINR(discountAmount)}
                </span>
              </div>
            )}
            {codCharge > 0 && (
              <div className="flex justify-between">
                <span className="text-[#75685A]">Cash on Delivery Charge</span>
                <span className="font-semibold tabular-nums">
                  + {formatINR(codCharge)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-lg font-semibold pt-3 border-t border-[#B89A62]/35">
              <span>Final Payable Amount</span>
              <span className="text-[#34291F] tabular-nums">
                {formatINR(totalAmount)}
              </span>
            </div>
          </div>

          {formError && (
            <div className="p-3.5 rounded-lg bg-[#34291F]/10 border border-[#34291F]/35 text-xs text-[#34291F] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn-dusty-rose w-full py-4 disabled:opacity-60 text-xs font-semibold tracking-[0.22em] uppercase rounded-[6px] cursor-pointer"
          >
            {submitting
              ? 'Saving Order Securely...'
              : `Place Order · ${formatINR(totalAmount)}`}
          </button>

          <div className="flex items-center justify-center gap-2 text-[11px] text-[#75685A]">
            <ShieldCheck className="w-4 h-4 text-[#34291F]" />
            <span>Orders are confirmed only after secure database recording</span>
          </div>
        </aside>
      </form>
    </div>
  );
};
