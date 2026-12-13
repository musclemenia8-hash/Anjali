import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Heart,
  LogOut,
  Package,
  Search,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../data/storefrontConfig';
import {
  fetchUserOrders,
  requestOrderCancellation,
} from '../services/storeService';
import type { Order, OrderStatus } from '../types';

interface AccountPageProps {
  initialTab?: 'profile' | 'orders' | 'track';
}

const ORDER_STEPS: OrderStatus[] = [
  'placed',
  'confirmed',
  'packed',
  'shipped',
  'delivered',
];

const STATUS_LABEL: Record<OrderStatus, string> = {
  placed: 'Order Placed',
  confirmed: 'Confirmed by Atelier',
  packed: 'Packed with Care',
  shipped: 'Dispatched',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export const AccountPage: React.FC<AccountPageProps> = ({
  initialTab = 'profile',
}) => {
  const { user, isAdmin, wishlist, signIn, signOut, navigate, showToast } =
    useStore();

  const [tab, setTab] = useState<'profile' | 'orders' | 'track'>(initialTab);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [trackInput, setTrackInput] = useState('');
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!user || !user.emailVerified) {
      setOrders([]);
      return;
    }
    let active = true;
    async function load() {
      setLoadingOrders(true);
      try {
        const list = await fetchUserOrders(user!.uid);
        if (active) setOrders(list);
      } catch {
        if (active) setOrders([]);
      } finally {
        if (active) setLoadingOrders(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [user]);

  const trackedOrder = useMemo(() => {
    const q = trackInput.trim().toUpperCase();
    if (!q) return null;
    return orders.find((o) => o.orderId.toUpperCase() === q) ?? null;
  }, [orders, trackInput]);

  const handleRequestCancellation = async (orderId: string) => {
    if (!cancelReason.trim()) {
      showToast('Please enter a brief cancellation reason.');
      return;
    }
    try {
      await requestOrderCancellation(orderId, cancelReason.trim());
      setOrders((prev) =>
        prev.map((o) =>
          o.orderId === orderId
            ? {
                ...o,
                cancellationRequested: true,
                cancellationReason: cancelReason.trim(),
              }
            : o
        )
      );
      setCancellingOrderId(null);
      setCancelReason('');
      showToast('Cancellation request sent to ANJALI JEWELS.');
    } catch {
      showToast('Could not submit cancellation request.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <button
        type="button"
        onClick={() => navigate({ type: 'home' })}
        className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] uppercase text-[#75685A] hover:text-[#34291F] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Boutique</span>
      </button>

      <div className="border-b border-[#B89A62]/35 pb-5 mb-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.26em] uppercase text-[#34291F] mb-1">
            PATRON PORTAL
          </p>
          <h1 className="font-serif text-[32px] sm:text-[42px] font-semibold text-[#34291F]">
            My Account &amp; Orders
          </h1>
        </div>

        {/* Segmented Tabs */}
        <div className="inline-flex items-center gap-1 p-1 bg-[#F8F1E5] border border-[#B89A62]/35 rounded-lg self-start sm:self-end">
          {(
            [
              { id: 'profile', label: 'My Account' },
              { id: 'orders', label: 'My Orders' },
              { id: 'track', label: 'Track Order' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 rounded-md text-xs font-semibold tracking-[0.12em] uppercase whitespace-nowrap cursor-pointer transition-colors ${
                tab === item.id
                  ? 'bg-[#34291F] text-[#F8F1E5]'
                  : 'text-[#34291F] hover:text-[#34291F]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {!user ? (
        <div className="max-w-lg mx-auto bg-[#F8F1E5] border border-[#B89A62]/45 rounded-2xl p-8 sm:p-10 text-center space-y-4 my-8">
          <UserIcon className="w-10 h-10 text-[#34291F] mx-auto" strokeWidth={1.5} />
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#34291F]">
            Sign In to Your Boutique Account
          </h2>
          <p className="text-sm text-[#75685A] leading-relaxed">
            Sign in with your verified Google account to view your saved orders, track live dispatch status, and sync your Royal Wishlist across devices.
          </p>
          <button
            type="button"
            onClick={() => void signIn()}
            className="px-7 py-3.5 bg-[#34291F] text-[#F8F1E5] hover:bg-[#241C14] text-xs font-semibold tracking-[0.2em] uppercase rounded-md transition-colors cursor-pointer"
          >
            Continue with Google
          </button>
        </div>
      ) : (
        <>
          {tab === 'profile' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-2xl p-6 space-y-4">
                <p className="text-[11px] font-semibold tracking-[0.22em] uppercase text-[#34291F]">
                  ACCOUNT DETAILS
                </p>
                <div className="space-y-1">
                  <p className="font-serif text-2xl font-semibold text-[#34291F]">
                    {user.displayName || 'Valued Collector'}
                  </p>
                  <p className="text-sm text-[#75685A]">{user.email}</p>
                </div>

                <div className="pt-4 border-t border-[#B89A62]/25 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => navigate({ type: 'wishlist' })}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#F3E9D9] border border-[#B89A62]/40 text-xs font-semibold uppercase tracking-[0.14em] text-[#34291F] rounded-md hover:border-[#34291F] cursor-pointer"
                  >
                    <Heart className="w-3.5 h-3.5 text-[#34291F]" />
                    <span>Royal Wishlist ({wishlist.length})</span>
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => navigate({ type: 'admin' })}
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#34291F] text-[#F8F1E5] text-xs font-semibold uppercase tracking-[0.14em] rounded-md hover:bg-[#241C14] cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Open Admin Atelier</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#34291F]/25 text-xs font-semibold uppercase tracking-[0.14em] text-[#75685A] hover:text-[#34291F] rounded-md cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>

              <div className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-2xl p-6 space-y-3">
                <p className="text-[11px] font-semibold tracking-[0.22em] uppercase text-[#34291F]">
                  ORDER SUMMARY
                </p>
                <p className="font-serif text-4xl font-semibold text-[#34291F] tabular-nums">
                  {orders.length}
                </p>
                <p className="text-sm text-[#75685A]">
                  Recorded boutique {orders.length === 1 ? 'order' : 'orders'} linked to your verified account.
                </p>
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className="pt-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#34291F] hover:underline cursor-pointer"
                >
                  View Order History →
                </button>
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="space-y-5">
              {loadingOrders ? (
                <p className="text-sm text-[#75685A] py-8 text-center">
                  Loading your boutique orders...
                </p>
              ) : orders.length === 0 ? (
                <div className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-2xl p-10 text-center">
                  <Package className="w-9 h-9 text-[#D9A69A] mx-auto mb-3" />
                  <h2 className="font-serif text-2xl font-semibold text-[#34291F] mb-2">
                    No Orders Placed Yet
                  </h2>
                  <p className="text-sm text-[#75685A] mb-5">
                    Once you place an order through checkout, your itemized receipt and live dispatch status will appear here.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate({ type: 'home' })}
                    className="px-6 py-3 bg-[#34291F] text-[#F8F1E5] text-xs font-semibold tracking-[0.2em] uppercase rounded-md cursor-pointer"
                  >
                    Explore Collections
                  </button>
                </div>
              ) : (
                orders.map((order) => {
                  const canCancel =
                    !order.cancellationRequested &&
                    order.orderStatus !== 'delivered' &&
                    order.orderStatus !== 'cancelled';

                  return (
                    <article
                      key={order.orderId}
                      className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-2xl p-6 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#B89A62]/25">
                        <div>
                          <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#34291F] tabular-nums">
                            Order #{order.orderId}
                          </p>
                          <p className="text-xs text-[#75685A] mt-0.5">
                            {order.createdAt
                              ? new Date(order.createdAt).toLocaleDateString('en-IN', {
                                  day: 'numeric',
                                  month: 'long',
                                  year: 'numeric',
                                })
                              : ''}{' '}
                            · PREPAID ·{' '}
                            {order.paymentStatus === 'paid'
                              ? 'Payment Verified'
                              : order.paymentStatus === 'failed'
                                ? 'Payment Failed'
                                : order.paymentStatus === 'refunded'
                                  ? 'Refunded'
                                  : 'Awaiting Payment'}
                            {order.transactionId ? ` · Txn: ${order.transactionId}` : ''}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#34291F]">
                            {order.paymentStatus === 'pending' && order.orderStatus === 'placed'
                              ? 'Prepaid Order Initiated'
                              : STATUS_LABEL[order.orderStatus]}
                          </p>
                          <p className="text-base font-semibold text-[#34291F] tabular-nums">
                            {formatINR(order.totalAmount)}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        {order.items.map((item) => (
                          <div
                            key={item.productId}
                            className="flex items-center justify-between gap-3 text-sm"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                className="w-11 h-12 rounded object-cover shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="font-serif text-base font-semibold text-[#34291F] truncate">
                                  {item.name}
                                </p>
                                <p className="text-xs text-[#75685A] tabular-nums">
                                  Qty {item.quantity} · {formatINR(item.sellingPrice)}
                                </p>
                              </div>
                            </div>
                            <span className="font-semibold tabular-nums">
                              {formatINR(item.sellingPrice * item.quantity)}
                            </span>
                          </div>
                        ))}
                      </div>

                      {order.cancellationRequested && (
                        <p className="text-xs text-[#34291F] font-medium flex items-center gap-1.5 pt-2">
                          <Clock className="w-3.5 h-3.5" />
                          <span>
                            Cancellation requested ({order.cancellationReason || 'Pending atelier review'})
                          </span>
                        </p>
                      )}

                      {canCancel && (
                        <div className="pt-2 border-t border-[#B89A62]/20">
                          {cancellingOrderId === order.orderId ? (
                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                value={cancelReason}
                                onChange={(e) => setCancelReason(e.target.value)}
                                placeholder="Reason for cancellation request"
                                className="flex-1 px-3 py-2 rounded-md bg-[#F3E9D9] border border-[#B89A62]/45 text-xs text-[#34291F] focus:outline-none focus:border-[#34291F]"
                              />
                              <button
                                type="button"
                                onClick={() => void handleRequestCancellation(order.orderId)}
                                className="px-4 py-2 bg-[#34291F] text-[#F8F1E5] text-xs uppercase tracking-[0.14em] rounded-md cursor-pointer"
                              >
                                Confirm Request
                              </button>
                              <button
                                type="button"
                                onClick={() => setCancellingOrderId(null)}
                                className="px-3 py-2 text-xs text-[#75685A] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setCancellingOrderId(order.orderId)}
                              className="text-xs font-semibold uppercase tracking-[0.16em] text-[#75685A] hover:text-[#34291F] cursor-pointer"
                            >
                              Request Order Cancellation
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          )}

          {tab === 'track' && (
            <div className="max-w-2xl space-y-6">
              <div className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-2xl p-6 space-y-4">
                <h2 className="font-serif text-2xl font-semibold text-[#34291F]">
                  Track Your Order Status
                </h2>
                <p className="text-sm text-[#75685A]">
                  Enter your ANJALI JEWELS Order ID (e.g., AJ-20261205-XXXX) to inspect your live fulfilment stage.
                </p>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#34291F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={trackInput}
                      onChange={(e) => setTrackInput(e.target.value)}
                      placeholder="Enter Order ID"
                      className="w-full pl-10 pr-4 py-2.5 rounded-md bg-[#F3E9D9] border border-[#B89A62]/45 text-sm text-[#34291F] uppercase focus:outline-none focus:border-[#34291F]"
                    />
                  </div>
                </div>

                {orders.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {orders.slice(0, 4).map((o) => (
                      <button
                        key={o.orderId}
                        type="button"
                        onClick={() => setTrackInput(o.orderId)}
                        className="text-xs underline underline-offset-4 text-[#34291F] hover:text-[#34291F] cursor-pointer tabular-nums"
                      >
                        {o.orderId}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {trackInput.trim() && (
                <div className="bg-[#F8F1E5] border border-[#B89A62]/40 rounded-2xl p-6">
                  {trackedOrder ? (
                    <div className="space-y-5">
                      <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#B89A62]/25">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#34291F]">
                            {trackedOrder.orderId}
                          </p>
                          <p className="font-serif text-2xl font-semibold text-[#34291F]">
                            {STATUS_LABEL[trackedOrder.orderStatus]}
                          </p>
                        </div>
                        <span className="text-base font-semibold tabular-nums text-[#34291F]">
                          {formatINR(trackedOrder.totalAmount)}
                        </span>
                      </div>

                      {trackedOrder.orderStatus === 'cancelled' ? (
                        <p className="text-sm text-[#34291F]">
                          This order has been marked as cancelled. Please reach out on WhatsApp for any assistance.
                        </p>
                      ) : (
                        <ol className="space-y-3">
                          {ORDER_STEPS.map((step, idx) => {
                            const currentIdx = ORDER_STEPS.indexOf(
                              trackedOrder.orderStatus
                            );
                            const completed = idx <= currentIdx;
                            return (
                              <li
                                key={step}
                                className="flex items-center gap-3 text-sm"
                              >
                                <CheckCircle2
                                  className={`w-5 h-5 shrink-0 ${
                                    completed ? 'text-[#34291F]' : 'text-[#B89A62]/45'
                                  }`}
                                />
                                <span
                                  className={
                                    completed
                                      ? 'font-semibold text-[#34291F]'
                                      : 'text-[#75685A]'
                                  }
                                >
                                  {STATUS_LABEL[step]}
                                </span>
                              </li>
                            );
                          })}
                        </ol>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-[#75685A]">
                      No order matching &ldquo;{trackInput.trim()}&rdquo; was found under your signed-in account.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
