import React from 'react';
import { Heart, Home, LayoutGrid, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const FloatingBottomNav: React.FC = () => {
  const { cartCount, wishlist, view, navigate, navigateByDestination } =
    useStore();

  const isHomeActive = view.type === 'home';
  const isAllProductsActive =
    view.type === 'collection' && view.filter === 'all';
  const isWishlistActive = view.type === 'wishlist';
  const isCartActive = view.type === 'cart';

  return (
    /* Separate Floating / Hanging Bottom Navigation Bar — Exact Dark Beige Match, Position & Height Locked Above Bottom Watermark Area */
    <nav
      aria-label="Quick floating navigation"
      className="fixed bottom-14 sm:bottom-12 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-[540px] h-[54px] sm:h-[60px] rounded-2xl bg-dark-beige-nav border border-[#8D6F47]/75 shadow-[0_14px_34px_rgba(32,18,12,0.28)] px-2 sm:px-3 flex items-center"
    >
      <div className="w-full grid grid-cols-4 items-center gap-1.5 sm:gap-2">
        {/* 1. Home */}
        <button
          type="button"
          onClick={() => navigate({ type: 'home' })}
          aria-current={isHomeActive ? 'page' : undefined}
          className={`group h-[44px] sm:h-[48px] flex flex-col items-center justify-center gap-1 px-2 rounded-xl transition-all duration-200 cursor-pointer ${
            isHomeActive
              ? 'bg-[#5E1928] text-[#FFFBF4] shadow-sm'
              : 'text-[#1E120B] hover:bg-[#5E1928]/12 hover:text-[#5E1928]'
          }`}
        >
          <Home
            className="w-[22px] h-[22px] sm:w-6 sm:h-6 shrink-0"
            strokeWidth={2}
          />
          <span className="text-[11px] sm:text-xs font-bold tracking-[0.03em] leading-none text-center truncate max-w-full">
            Home
          </span>
        </button>

        {/* 2. All Products */}
        <button
          type="button"
          onClick={() => navigateByDestination('all')}
          aria-current={isAllProductsActive ? 'page' : undefined}
          className={`group h-[44px] sm:h-[48px] flex flex-col items-center justify-center gap-1 px-2 rounded-xl transition-all duration-200 cursor-pointer ${
            isAllProductsActive
              ? 'bg-[#5E1928] text-[#FFFBF4] shadow-sm'
              : 'text-[#1E120B] hover:bg-[#5E1928]/12 hover:text-[#5E1928]'
          }`}
        >
          <LayoutGrid
            className="w-[22px] h-[22px] sm:w-6 sm:h-6 shrink-0"
            strokeWidth={2}
          />
          <span className="text-[11px] sm:text-xs font-bold tracking-[0.03em] leading-none text-center truncate max-w-full">
            All Products
          </span>
        </button>

        {/* 3. Wishlist */}
        <button
          type="button"
          onClick={() => navigate({ type: 'wishlist' })}
          aria-current={isWishlistActive ? 'page' : undefined}
          className={`group relative h-[44px] sm:h-[48px] flex flex-col items-center justify-center gap-1 px-2 rounded-xl transition-all duration-200 cursor-pointer ${
            isWishlistActive
              ? 'bg-[#5E1928] text-[#FFFBF4] shadow-sm'
              : 'text-[#1E120B] hover:bg-[#5E1928]/12 hover:text-[#5E1928]'
          }`}
        >
          <span className="relative inline-flex">
            <Heart
              className="w-[22px] h-[22px] sm:w-6 sm:h-6 shrink-0"
              strokeWidth={2}
              fill={isWishlistActive ? 'currentColor' : 'none'}
            />
            {wishlist.length > 0 && (
              <span
                className={`absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full text-[10px] font-extrabold flex items-center justify-center tabular-nums shadow-xs ${
                  isWishlistActive
                    ? 'bg-[#FFFBF4] text-[#5E1928]'
                    : 'bg-[#5E1928] text-[#FFFBF4]'
                }`}
              >
                {wishlist.length}
              </span>
            )}
          </span>
          <span className="text-[11px] sm:text-xs font-bold tracking-[0.03em] leading-none text-center truncate max-w-full">
            Wishlist
          </span>
        </button>

        {/* 4. Add to Cart */}
        <button
          type="button"
          onClick={() => navigate({ type: 'cart' })}
          aria-current={isCartActive ? 'page' : undefined}
          className={`group relative h-[44px] sm:h-[48px] flex flex-col items-center justify-center gap-1 px-2 rounded-xl transition-all duration-200 cursor-pointer ${
            isCartActive
              ? 'bg-[#5E1928] text-[#FFFBF4] shadow-sm'
              : 'text-[#1E120B] hover:bg-[#5E1928]/12 hover:text-[#5E1928]'
          }`}
        >
          <span className="relative inline-flex">
            <ShoppingBag
              className="w-[22px] h-[22px] sm:w-6 sm:h-6 shrink-0"
              strokeWidth={2}
            />
            {cartCount > 0 && (
              <span
                className={`absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full text-[10px] font-extrabold flex items-center justify-center tabular-nums shadow-xs ${
                  isCartActive
                    ? 'bg-[#FFFBF4] text-[#5E1928]'
                    : 'bg-[#5E1928] text-[#FFFBF4]'
                }`}
              >
                {cartCount}
              </span>
            )}
          </span>
          <span className="text-[11px] sm:text-xs font-bold tracking-[0.03em] leading-none text-center truncate max-w-full">
            Add to Cart
          </span>
        </button>
      </div>
    </nav>
  );
};
