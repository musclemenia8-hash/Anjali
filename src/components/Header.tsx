import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  Heart,
  Menu,
  MessageCircle,
  MoreVertical,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BRAND_LOGO_URL, CATEGORY_ORDER } from '../data/catalogue';
import { buildWhatsAppUrl } from '../data/storefrontConfig';

interface HeaderProps {
  onFocusSearch: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onFocusSearch }) => {
  const {
    config,
    cartCount,
    wishlist,
    user,
    isAdmin,
    navigate,
    navigateByDestination,
  } = useStore();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const quickMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        quickMenuRef.current &&
        !quickMenuRef.current.contains(e.target as Node)
      ) {
        setQuickMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        setQuickMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const announcementPhrase =
    config.announcementText || 'COMPLIMENTARY INSURED SHIPPING ACROSS INDIA';

  return (
    <>
      {/* Top Announcement Strip — Rich Espresso Brown with High-Contrast Ivory Text */}
      <div className="w-full bg-gradient-to-r from-[#2B170E] via-[#3E2216] to-[#2B170E] border-b border-[#C4A265]/45 overflow-hidden py-2">
        <div className="animate-marquee-ltr flex items-center whitespace-nowrap">
          {Array.from({ length: 8 }).map((_, idx) => (
            <span
              key={idx}
              className="inline-flex items-center text-[11px] sm:text-xs font-bold tracking-[0.22em] uppercase text-[#FFFBF4] px-8"
            >
              <span>{announcementPhrase}</span>
              <span className="ml-8 text-[#D8BA82]" aria-hidden="true">
                ✦
              </span>
            </span>
          ))}
        </div>
      </div>

      {/* Restored Original Sticky Top Navigation Bar — Premium Dark Beige */}
      <header className="sticky top-0 z-40 w-full bg-dark-beige-nav border-b border-[#8D6F47]/65">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-[88px] sm:h-[102px] md:h-[114px] grid grid-cols-[auto_1fr_auto] lg:grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4">
          {/* Left: Hamburger Drawer Trigger & Desktop Quick Links */}
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open boutique navigation menu"
              className="w-10 h-10 rounded-[6px] flex items-center justify-center text-[#1E120B] hover:bg-[#5E1928]/12 hover:text-[#5E1928] transition-colors cursor-pointer"
            >
              <Menu className="w-[22px] h-[22px]" strokeWidth={1.9} />
            </button>

            <nav
              aria-label="Primary collections"
              className="hidden lg:flex items-center gap-5 ml-2"
            >
              <button
                type="button"
                onClick={() =>
                  navigateByDestination('category:Bridal Jewellery Sets')
                }
                className="text-xs font-bold tracking-[0.16em] uppercase text-[#1E120B] hover:text-[#5E1928] transition-colors cursor-pointer"
              >
                Bridal
              </button>
              <button
                type="button"
                onClick={() =>
                  navigateByDestination('category:Royal Kundan Jewellery')
                }
                className="text-xs font-bold tracking-[0.16em] uppercase text-[#1E120B] hover:text-[#5E1928] transition-colors cursor-pointer"
              >
                Kundan
              </button>
              <button
                type="button"
                onClick={() =>
                  navigateByDestination('category:Temple Jewellery')
                }
                className="text-xs font-bold tracking-[0.16em] uppercase text-[#1E120B] hover:text-[#5E1928] transition-colors cursor-pointer"
              >
                Temple
              </button>
              <button
                type="button"
                onClick={() => navigateByDestination('all')}
                className="text-xs font-bold tracking-[0.16em] uppercase text-[#1E120B] hover:text-[#5E1928] transition-colors cursor-pointer"
              >
                All Pieces
              </button>
            </nav>
          </div>

          {/* Center: Official ANJALI JEWELS Logo Only (Slightly Larger, Crisp, Original Proportions) */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => navigate({ type: 'home' })}
              aria-label="ANJALI JEWELS Home"
              className="group flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5E1928] rounded-[6px]"
            >
              <div className="h-[68px] sm:h-[80px] md:h-[90px] aspect-[1280/871] rounded-[6px] overflow-hidden border border-[#8D6F47]/80 shadow-[0_4px_14px_rgba(38,20,14,0.22)] group-hover:border-[#5E1928] transition-all duration-200 shrink-0">
                <img
                  src={BRAND_LOGO_URL}
                  alt="ANJALI JEWELS Official Logo"
                  className="w-full h-full object-contain block"
                />
              </div>
            </button>
          </div>

          {/* Right: Search, Wishlist, Cart & Three-Dot Quick Menu */}
          <div className="flex items-center justify-end gap-0.5 sm:gap-1.5">
            <button
              type="button"
              onClick={onFocusSearch}
              aria-label="Search jewellery catalogue"
              className="w-10 h-10 rounded-[6px] flex items-center justify-center text-[#1E120B] hover:bg-[#5E1928]/12 hover:text-[#5E1928] transition-colors cursor-pointer"
            >
              <Search className="w-5 h-5" strokeWidth={1.9} />
            </button>

            <button
              type="button"
              onClick={() => navigate({ type: 'wishlist' })}
              aria-label="Royal Wishlist"
              className="relative w-10 h-10 rounded-[6px] flex items-center justify-center text-[#1E120B] hover:bg-[#5E1928]/12 hover:text-[#5E1928] transition-colors cursor-pointer"
            >
              <Heart className="w-5 h-5" strokeWidth={1.9} />
              {wishlist.length > 0 && (
                <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#5E1928] text-[#FFFBF4] text-[10px] font-bold flex items-center justify-center tabular-nums shadow-xs">
                  {wishlist.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate({ type: 'cart' })}
              aria-label="Shopping Bag"
              className="relative w-10 h-10 rounded-[6px] flex items-center justify-center text-[#1E120B] hover:bg-[#5E1928]/12 hover:text-[#5E1928] transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-5 h-5" strokeWidth={1.9} />
              {cartCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#5E1928] text-[#FFFBF4] text-[10px] font-bold flex items-center justify-center tabular-nums shadow-xs">
                  {cartCount}
                </span>
              )}
            </button>

            {/* Three-Dot Quick Menu */}
            <div className="relative" ref={quickMenuRef}>
              <button
                type="button"
                onClick={() => setQuickMenuOpen((prev) => !prev)}
                aria-label="Account and boutique options"
                aria-expanded={quickMenuOpen}
                className="w-10 h-10 rounded-[6px] flex items-center justify-center text-[#1E120B] hover:bg-[#5E1928]/12 hover:text-[#5E1928] transition-colors cursor-pointer"
              >
                <MoreVertical className="w-5 h-5" strokeWidth={1.9} />
              </button>

              {quickMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-xl bg-[#FAF4EB] border border-[#8D6F47]/65 shadow-[0_14px_36px_rgba(32,18,12,0.22)] py-2 z-50">
                  <button
                    type="button"
                    onClick={() => {
                      setQuickMenuOpen(false);
                      navigate({ type: 'account', tab: 'profile' });
                    }}
                    className="w-full px-4 py-2.5 text-left text-[14px] font-semibold text-[#110804] hover:bg-[#F2D6DA]/65 hover:text-[#4A101E] flex items-center gap-3 transition-colors cursor-pointer"
                  >
                    <User className="w-4 h-4 text-[#5E1928]" />
                    <span>
                      {user
                        ? user.displayName || 'My Boutique Account'
                        : 'Sign In / My Account'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setQuickMenuOpen(false);
                      navigate({ type: 'account', tab: 'orders' });
                    }}
                    className="w-full px-4 py-2.5 text-left text-[14px] font-semibold text-[#110804] hover:bg-[#F2D6DA]/65 hover:text-[#4A101E] flex items-center gap-3 transition-colors cursor-pointer"
                  >
                    <Package className="w-4 h-4 text-[#5E1928]" />
                    <span>My Orders &amp; Tracking</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setQuickMenuOpen(false);
                      navigate({ type: 'info', page: 'heritage' });
                    }}
                    className="w-full px-4 py-2.5 text-left text-[14px] font-semibold text-[#110804] hover:bg-[#F2D6DA]/65 hover:text-[#4A101E] flex items-center gap-3 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-[#5E1928]" />
                    <span>Heritage Chronicle</span>
                  </button>

                  <a
                    href={buildWhatsAppUrl(
                      config.contact.whatsapp,
                      'Hello ANJALI JEWELS, I would like personal styling assistance.'
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setQuickMenuOpen(false)}
                    className="w-full px-4 py-2.5 text-left text-[14px] font-semibold text-[#110804] hover:bg-[#F2D6DA]/65 hover:text-[#4A101E] flex items-center gap-3 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4 text-[#5E1928]" />
                    <span>WhatsApp Concierge</span>
                  </a>

                  <div className="my-1.5 border-t border-[#8D6F47]/25" />

                  <button
                    type="button"
                    onClick={() => {
                      setQuickMenuOpen(false);
                      navigate({ type: 'admin' });
                    }}
                    className="w-full px-4 py-2.5 text-left text-[14px] font-bold text-[#4A101E] hover:bg-[#F2D6DA]/65 flex items-center gap-3 transition-colors cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#5E1928]" />
                    <span>
                      {isAdmin ? 'Admin Atelier (Signed In)' : 'Admin Atelier'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Sliding Boutique Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <button
            type="button"
            aria-label="Close navigation drawer"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-[#1B100A]/60 backdrop-blur-[2px]"
          />

          <aside
            aria-label="Boutique directory"
            className="relative z-10 w-[86vw] max-w-sm h-full bg-[#F6EFE4] border-r border-[#8D6F47]/65 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Drawer Header */}
            <div className="px-5 py-4 bg-dark-beige-nav border-b border-[#8D6F47]/65 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-12 aspect-[1280/871] rounded-[4px] overflow-hidden border border-[#8D6F47]/75 shrink-0">
                  <img
                    src={BRAND_LOGO_URL}
                    alt="ANJALI JEWELS Logo"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <p className="font-serif text-base font-bold tracking-[0.12em] text-[#1E120B]">
                    ANJALI JEWELS
                  </p>
                  <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-[#4A3326]">
                    Janakpuri · New Delhi
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="w-9 h-9 rounded-[6px] flex items-center justify-center text-[#1E120B] hover:bg-[#5E1928]/12 hover:text-[#5E1928] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6 pb-24">
              {/* Quick Highlights */}
              <div className="space-y-1">
                <p className="text-[10px] font-bold tracking-[0.24em] uppercase text-[#5E1928] mb-2">
                  Explore Boutique
                </p>
                {[
                  { label: 'Home Boutique', action: () => navigate({ type: 'home' }) },
                  {
                    label: 'All Jewellery Collections',
                    action: () => navigateByDestination('all'),
                  },
                  {
                    label: 'Featured Masterpieces',
                    action: () => navigateByDestination('featured'),
                  },
                  {
                    label: 'New Arrivals',
                    action: () => navigateByDestination('new-arrivals'),
                  },
                  {
                    label: 'Best Sellers',
                    action: () => navigateByDestination('best-sellers'),
                  },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      item.action();
                    }}
                    className="w-full flex items-center justify-between py-2.5 px-3 rounded-lg text-sm font-semibold text-[#1E120B] hover:bg-[#F2D6DA]/65 hover:text-[#5E1928] transition-colors cursor-pointer"
                  >
                    <span>{item.label}</span>
                    <ChevronRight className="w-4 h-4 opacity-60" />
                  </button>
                ))}
              </div>

              {/* Categories — Enhanced Readability & Dark Contrast */}
              <div className="space-y-1.5 pt-4 border-t border-[#8D6F47]/25">
                <p className="text-[11px] font-bold tracking-[0.24em] uppercase text-[#4A101E] mb-2.5">
                  Shop by Category
                </p>
                {CATEGORY_ORDER.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      navigateByDestination(`category:${cat}`);
                    }}
                    className="w-full flex items-center justify-between py-2.5 px-3 rounded-lg text-[15px] sm:text-base font-semibold text-[#110804] hover:bg-[#F2D6DA]/70 hover:text-[#4A101E] transition-colors cursor-pointer"
                  >
                    <span>{cat}</span>
                    <ChevronRight className="w-4 h-4 text-[#34291F]/80 shrink-0" />
                  </button>
                ))}
              </div>

              {/* Client Care & Account */}
              <div className="space-y-1 pt-4 border-t border-[#8D6F47]/25">
                <p className="text-[10px] font-bold tracking-[0.24em] uppercase text-[#5E1928] mb-2">
                  Client Care
                </p>
                {[
                  {
                    label: 'My Orders & Track Order',
                    action: () => navigate({ type: 'account', tab: 'orders' }),
                  },
                  {
                    label: 'About ANJALI JEWELS',
                    action: () => navigate({ type: 'info', page: 'about' }),
                  },
                  {
                    label: 'Shipping & COD Info',
                    action: () => navigate({ type: 'info', page: 'shipping' }),
                  },
                  {
                    label: 'FAQ & Jewellery Care',
                    action: () => navigate({ type: 'info', page: 'faq' }),
                  },
                  {
                    label: 'Contact Boutique',
                    action: () => navigate({ type: 'info', page: 'contact' }),
                  },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      item.action();
                    }}
                    className="w-full flex items-center justify-between py-2 px-3 rounded-lg text-[13px] font-medium text-[#2A1B12] hover:bg-[#F2D6DA]/65 hover:text-[#5E1928] transition-colors cursor-pointer"
                  >
                    <span>{item.label}</span>
                    <ChevronRight className="w-3.5 h-3.5 opacity-55" />
                  </button>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
