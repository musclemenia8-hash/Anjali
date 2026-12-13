import React, { Suspense, lazy, useEffect, useRef } from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';
import { Footer } from './components/Footer';
import { FloatingBottomNav } from './components/FloatingBottomNav';

// Code-split secondary routes to keep initial homepage bundle lightweight and fast
const CollectionPage = lazy(() =>
  import('./components/CollectionPage').then((m) => ({ default: m.CollectionPage }))
);
const ProductDetailPage = lazy(() =>
  import('./components/ProductDetailPage').then((m) => ({
    default: m.ProductDetailPage,
  }))
);
const CartPage = lazy(() =>
  import('./components/CartPage').then((m) => ({ default: m.CartPage }))
);
const CheckoutPage = lazy(() =>
  import('./components/CheckoutPage').then((m) => ({ default: m.CheckoutPage }))
);
const OrderConfirmationPage = lazy(() =>
  import('./components/OrderConfirmationPage').then((m) => ({
    default: m.OrderConfirmationPage,
  }))
);
const AccountPage = lazy(() =>
  import('./components/AccountPage').then((m) => ({ default: m.AccountPage }))
);
const InfoPages = lazy(() =>
  import('./components/InfoPages').then((m) => ({ default: m.InfoPages }))
);
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);

const RouteFallback: React.FC = () => (
  <div className="max-w-7xl mx-auto px-4 py-16 text-center text-xs font-semibold uppercase tracking-[0.22em] text-[#75685A]">
    Loading ANJALI JEWELS...
  </div>
);

const BoutiqueShell: React.FC = () => {
  const { view, navigate, toast } = useStore();
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Support deep links like #product=aj-006-rajwada-kundan-set and direct #admin route
  useEffect(() => {
    const syncHash = () => {
      const hash = window.location.hash;
      if (hash.startsWith('#product=')) {
        const id = decodeURIComponent(hash.replace('#product=', ''));
        if (id) navigate({ type: 'product', productId: id });
      } else if (hash === '#admin') {
        navigate({ type: 'admin' });
      }
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, [navigate]);

  const handleFocusSearch = () => {
    if (view.type !== 'home') {
      navigate({ type: 'home' });
      window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 100);
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
      searchInputRef.current?.focus();
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-luxury-dark-beige text-[#2A1B12]">
      <Header onFocusSearch={handleFocusSearch} />

      <main className="flex-1 w-full">
        {view.type === 'home' ? (
          <HomePage searchInputRef={searchInputRef} />
        ) : (
          <Suspense fallback={<RouteFallback />}>
            {view.type === 'collection' && (
              <CollectionPage
                mode="collection"
                filter={view.filter}
                title={view.title}
                subtitle={view.subtitle}
              />
            )}

            {view.type === 'search' && (
              <CollectionPage
                mode="search"
                title={`Search: "${view.query}"`}
                subtitle="Results across the ANJALI JEWELS archive"
                searchQuery={view.query}
              />
            )}

            {view.type === 'wishlist' && (
              <CollectionPage
                mode="wishlist"
                title="Royal Wishlist"
                subtitle="Your curated selection of ANJALI JEWELS pieces"
              />
            )}

            {view.type === 'product' && (
              <ProductDetailPage productId={view.productId} />
            )}

            {view.type === 'cart' && <CartPage />}

            {view.type === 'checkout' && (
              <CheckoutPage buyNowItem={view.buyNowItem} />
            )}

            {view.type === 'order-confirmation' && (
              <OrderConfirmationPage order={view.order} />
            )}

            {view.type === 'account' && <AccountPage initialTab={view.tab} />}

            {view.type === 'info' && <InfoPages page={view.page} />}

            {view.type === 'admin' && <AdminDashboard />}
          </Suspense>
        )}
      </main>

      <Footer />

      {/* Separate Hanging Bottom Navigation Bar */}
      <FloatingBottomNav />

      {/* Subtle Toast Feedback — Elevated Above Floating Bottom Bar */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[126px] sm:bottom-[118px] left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-lg bg-[#34291F] text-[#F3E9D9] border border-[#B89A62]/70 shadow-xl text-xs font-medium tracking-[0.12em] uppercase text-center max-w-[90vw]"
        >
          {toast.text}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <BoutiqueShell />
      </StoreProvider>
    </ErrorBoundary>
  );
}
