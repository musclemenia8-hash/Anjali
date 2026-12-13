import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Gem,
  MessageCircle,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CATEGORY_COVER_IMAGES, CATEGORY_ORDER } from '../data/catalogue';
import { HERO_SHOWCASE_VIDEOS } from '../data/storefrontConfig';
import { submitReview } from '../services/storeService';
import { HeroSlider } from './HeroSlider';
import { ProductCard } from './ProductCard';
import { SearchBar } from './SearchBar';
import { ShowcaseVideo } from './ShowcaseVideo';

interface HomePageProps {
  searchInputRef: React.RefObject<HTMLInputElement | null>;
}

export const HomePage: React.FC<HomePageProps> = ({ searchInputRef }) => {
  const {
    products,
    config,
    reviews,
    user,
    signIn,
    navigate,
    navigateByDestination,
    showToast,
  } = useStore();

  // Shop by Category: display 4 categories initially in a 2 × 2 grid, +4 on Load More
  const [visibleCategoryCount, setVisibleCategoryCount] = useState(4);
  const [copiedCode, setCopiedCode] = useState(false);

  // Authentic Customer Review Submission Form
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [revName, setRevName] = useState(user?.displayName || '');
  const [revCity, setRevCity] = useState('');
  const [revProductId, setRevProductId] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const categoryCards = useMemo(() => {
    return CATEGORY_ORDER.map((category) => {
      const count = products.filter((p) => p.category === category).length;
      return {
        category,
        count,
        imageUrl:
          CATEGORY_COVER_IMAGES[category] ||
          products.find((p) => p.category === category)?.imageUrl ||
          '/uploads/images/webp/1796489557264_c8f89dae.webp',
      };
    }).filter((c) => c.count > 0);
  }, [products]);

  // Strictly 6 Featured Masterpieces (max 6)
  const featuredProducts = useMemo(() => {
    const flagged = products.filter((p) => p.isFeatured);
    if (flagged.length >= 6) return flagged.slice(0, 6);
    const usedIds = new Set(flagged.map((p) => p.id));
    const supplement = products.filter((p) => !usedIds.has(p.id));
    return [...flagged, ...supplement].slice(0, 6);
  }, [products]);

  // Strictly 6 New Arrivals (max 6)
  const newArrivals = useMemo(() => {
    const arrivals = products.filter((p) => p.isNewArrival);
    if (arrivals.length >= 6) return arrivals.slice(0, 6);
    const usedIds = new Set(arrivals.map((p) => p.id));
    const supplement = products.filter((p) => !usedIds.has(p.id));
    return [...arrivals, ...supplement].slice(0, 6);
  }, [products]);

  const bestSellers = useMemo(
    () => products.filter((p) => p.isBestSeller).slice(0, 4),
    [products]
  );

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      showToast(`Copied privilege code "${code}"`);
      window.setTimeout(() => setCopiedCode(false), 2400);
    } catch {
      showToast(`Use code "${code}" at checkout`);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeUser = user ?? (await signIn());
    if (!activeUser || !activeUser.emailVerified) {
      showToast(
        'Please sign in with a verified Google account to submit a review.'
      );
      return;
    }
    if (revName.trim().length < 2 || revComment.trim().length < 5) {
      showToast('Please enter your name and a brief review.');
      return;
    }

    const matchedProduct = products.find((p) => p.id === revProductId);
    setSubmittingReview(true);
    try {
      await submitReview({
        id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId: activeUser.uid,
        productId: matchedProduct?.id,
        productName: matchedProduct?.name,
        customerName: revName.trim(),
        city: revCity.trim() || undefined,
        rating: revRating,
        comment: revComment.trim(),
        verifiedPurchase: false,
        approved: false,
      });
      setRevComment('');
      setRevCity('');
      setRevProductId('');
      setRevRating(5);
      setReviewFormOpen(false);
      showToast(
        'Thank you! Your review has been sent to ANJALI JEWELS for approval.'
      );
    } catch {
      showToast('Could not submit your review right now. Please try again.');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="w-full pb-12 bg-transparent">
      {/* Centered Catalogue Search Bar + Real AI Visual Search */}
      <SearchBar inputRef={searchInputRef} />

      {/* Centered Editorial Heading & Flanking Gold Lines ROYAL ARCHIVE */}
      <section className="max-w-6xl mx-auto px-4 pt-3.5 pb-5 text-center space-y-2.5">
        <h1 className="font-serif text-[40px] sm:text-[59px] lg:text-[72px] font-bold tracking-[0.03em] uppercase text-[#1E120B] leading-[1.06] [text-wrap:balance]">
          DISCOVER THE ART OF TIMELESS ELEGANCE
        </h1>
        <div className="flex items-center justify-center gap-4 max-w-md mx-auto">
          <span
            className="h-[1.5px] flex-1 bg-[#8F6A3C]/70"
            aria-hidden="true"
          />
          <span className="text-[11px] sm:text-xs font-bold tracking-[0.28em] uppercase text-[#4A3326]">
            ROYAL ARCHIVE
          </span>
          <span
            className="h-[1.5px] flex-1 bg-[#8F6A3C]/70"
            aria-hidden="true"
          />
        </div>
      </section>

      {/* Premium Luxury Framed Hero Showcase */}
      <HeroSlider />

      {/* 3 Refined Boutique Service Information Strips — Exact Privilege Offer Blush Background */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
          <div className="bg-blush-peach-banner border border-[#B08B4F]/50 rounded-xl px-5 py-4 flex items-center gap-3.5 shadow-[0_3px_14px_rgba(30,18,11,0.08)]">
            <Truck
              className="w-5 h-5 text-[#8F3F50] shrink-0"
              strokeWidth={1.8}
            />
            <div>
              <p className="text-xs font-bold tracking-[0.16em] uppercase text-[#1E120B]">
                FIXED ₹100 SHIPPING · PREPAID ONLY
              </p>
              <p className="text-xs sm:text-[13px] font-medium text-[#3D251C] mt-0.5">
                Insured pan-India delivery once per order from Janakpuri, New Delhi
              </p>
            </div>
          </div>

          <div className="bg-blush-peach-banner border border-[#B08B4F]/50 rounded-xl px-5 py-4 flex items-center gap-3.5 shadow-[0_3px_14px_rgba(30,18,11,0.08)]">
            <Gem
              className="w-5 h-5 text-[#8F3F50] shrink-0"
              strokeWidth={1.8}
            />
            <div>
              <p className="text-xs font-bold tracking-[0.16em] uppercase text-[#1E120B]">
                PREMIUM JEWELLERY COLLECTION
              </p>
              <p className="text-xs sm:text-[13px] font-medium text-[#3D251C] mt-0.5">
                Curated Bridal, Kundan, Polki-Inspired &amp; Temple ensembles
              </p>
            </div>
          </div>

          <div className="bg-blush-peach-banner border border-[#B08B4F]/50 rounded-xl px-5 py-4 flex items-center gap-3.5 shadow-[0_3px_14px_rgba(30,18,11,0.08)]">
            <MessageCircle
              className="w-5 h-5 text-[#8F3F50] shrink-0"
              strokeWidth={1.8}
            />
            <div>
              <p className="text-xs font-bold tracking-[0.16em] uppercase text-[#1E120B]">
                PERSONAL WHATSAPP ASSISTANCE
              </p>
              <p className="text-xs sm:text-[13px] font-medium text-[#3D251C] mt-0.5">
                Direct bridal styling &amp; concierge on +91 93198 62576
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Promotional Banner 1 — Compact Privilege Offers with Luminous Blush-Champagne Gradient */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 sm:py-3.5">
        <div className="rounded-2xl bg-blush-peach-banner border border-[#B08B4F]/45 px-5 py-4 sm:px-7 sm:py-5 text-[#1E120B] flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-5">
          <div className="max-w-2xl space-y-1">
            <p className="text-[11px] font-bold tracking-[0.24em] uppercase text-[#763140]">
              {config.promoBanner1.eyebrow}
            </p>
            <h2 className="font-serif text-[34px] sm:text-[44px] font-bold leading-[1.12] text-[#1E120B] [text-wrap:balance]">
              {config.promoBanner1.headline}
            </h2>
            <p className="text-xs sm:text-sm font-medium text-[#3D251C] leading-snug">
              {config.promoBanner1.supportingText}
            </p>
          </div>

          <div className="flex flex-row flex-wrap items-center gap-2.5 shrink-0">
            {config.promoBanner1.code && (
              <button
                type="button"
                onClick={() => void handleCopyCode(config.promoBanner1.code!)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[6px] bg-white/85 border border-[#8F3F50]/55 text-xs font-bold tracking-[0.18em] uppercase text-[#1E120B] hover:bg-white cursor-pointer"
              >
                <span>{config.promoBanner1.code}</span>
                {copiedCode ? (
                  <Check className="w-4 h-4 text-[#8F3F50]" />
                ) : (
                  <Copy className="w-4 h-4 text-[#8F3F50]" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                navigateByDestination(config.promoBanner1.destination)
              }
              className="btn-dusty-rose px-5 py-2.5 rounded-[6px] text-xs font-bold tracking-[0.18em] uppercase cursor-pointer whitespace-nowrap"
            >
              {config.promoBanner1.ctaLabel}
            </button>
          </div>
        </div>
      </section>

      {/* Shop by Category — Exactly TWO Equal-Width Cards Side by Side on Mobile, Tablet & Desktop */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-11">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div>
            <p className="text-xs font-bold tracking-[0.26em] uppercase text-[#763140] mb-1">
              CURATED ARCHIVES
            </p>
            <h2 className="font-serif text-[48px] sm:text-[64px] lg:text-[72px] font-bold text-[#1E120B] leading-[1.06] [text-wrap:balance]">
              Shop by Category
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigateByDestination('all')}
            className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-bold tracking-[0.16em] uppercase text-[#1E120B] hover:text-[#8F3F50] self-start sm:self-end transition-colors cursor-pointer"
          >
            <span>Explore All {products.length} Pieces</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:gap-6">
          {categoryCards.slice(0, visibleCategoryCount).map((item) => (
            <button
              key={item.category}
              type="button"
              onClick={() =>
                navigateByDestination(`category:${item.category}`)
              }
              className="group relative rounded-xl overflow-hidden border border-[#B08B4F]/55 aspect-[4/5] sm:aspect-[4/3] lg:aspect-[16/10] text-left bg-[#1E120B] shadow-[0_8px_24px_rgba(30,18,11,0.16)] cursor-pointer"
            >
              <img
                src={item.imageUrl}
                alt={item.category}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#190F0A]/92 via-[#190F0A]/32 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-5 lg:p-6 flex items-end justify-between gap-2 sm:gap-4">
                <div className="min-w-0">
                  <p className="text-[10px] sm:text-xs font-bold tracking-[0.18em] uppercase text-[#F3D7AD] tabular-nums">
                    {item.count}{' '}
                    {item.count === 1 ? 'MASTERPIECE' : 'MASTERPIECES'}
                  </p>
                  <h3 className="font-serif text-[18px] sm:text-[26px] lg:text-[32px] font-bold text-[#FFFBF4] mt-0.5 leading-tight drop-shadow-sm">
                    {item.category}
                  </h3>
                </div>
                <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-[6px] bg-[#5E1928] text-[#FFFBF4] flex items-center justify-center group-hover:bg-[#4A121F] transition-colors shrink-0 shadow-sm">
                  <ArrowRight className="w-4 h-4" />
                </span>
              </div>
            </button>
          ))}
        </div>

        {visibleCategoryCount < categoryCards.length && (
          <div className="mt-7 text-center">
            <button
              type="button"
              onClick={() =>
                setVisibleCategoryCount((prev) =>
                  Math.min(categoryCards.length, prev + 4)
                )
              }
              className="btn-maroon px-8 py-3.5 rounded-[6px] text-xs sm:text-[13px] font-bold tracking-[0.18em] uppercase cursor-pointer"
            >
              Load More Categories ({categoryCards.length - visibleCategoryCount}{' '}
              Remaining)
            </button>
          </div>
        )}
      </section>

      {/* Featured Masterpieces — Dedicated Cropped Video (20% Top/Bottom) + Strictly 6 Catalogues */}
      <section className="perf-section max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 border-t border-[#8F6A3C]/30">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 mb-7">
          <div>
            <p className="text-xs font-bold tracking-[0.26em] uppercase text-[#763140] mb-1">
              THE ROYAL SIGNATURE ARCHIVE
            </p>
            <h2 className="font-serif text-[48px] sm:text-[64px] lg:text-[72px] font-bold text-[#1E120B] leading-[1.06] [text-wrap:balance]">
              Featured Masterpieces
            </h2>
          </div>
          <span className="text-xs sm:text-[13px] font-bold tracking-[0.16em] uppercase text-[#4A3326]">
            6 Signature Pieces
          </span>
        </div>

        {/* Homepage Promotional Video 1 — Between Shop by Category & New Arrivals (Hero Video 1 · 9:16) */}
        <div className="mb-8 sm:mb-10">
          <ShowcaseVideo
            src={HERO_SHOWCASE_VIDEOS[0].streamUrl}
            lowBandwidthSrc={HERO_SHOWCASE_VIDEOS[0].lowBandwidthUrl}
            fallbackSrc={HERO_SHOWCASE_VIDEOS[0].sourceUrl}
            poster={HERO_SHOWCASE_VIDEOS[0].posterWebpUrl}
            ariaLabel={`ANJALI JEWELS ${HERO_SHOWCASE_VIDEOS[0].label} — Featured Masterpieces Showcase`}
            focusY={50}
            aspectClass="aspect-[9/16]"
            maxWidthClass="max-w-[340px] sm:max-w-[380px]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {featuredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              variant="featured"
            />
          ))}
        </div>
      </section>

      {/* New Arrivals — 2nd Uploaded Video (Position 2) + Strictly 6 Products */}
      <section className="perf-section max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 border-t border-[#8F6A3C]/30">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 mb-7">
          <div>
            <p className="text-xs font-bold tracking-[0.26em] uppercase text-[#5E1928] mb-1">
              NEWLY UNVEILED
            </p>
            <h2 className="font-serif text-[48px] sm:text-[64px] lg:text-[72px] font-bold text-[#1E120B] leading-[1.06] [text-wrap:balance]">
              New Arrivals
            </h2>
          </div>
          <span className="text-xs sm:text-[13px] font-bold tracking-[0.16em] uppercase text-[#4A3326]">
            6 Curated Releases
          </span>
        </div>

        {/* Homepage Promotional Video 2 — New Arrivals (Hero Video 2 · 9:16) */}
        <div className="mb-8 sm:mb-10">
          <ShowcaseVideo
            src={HERO_SHOWCASE_VIDEOS[1].streamUrl}
            lowBandwidthSrc={HERO_SHOWCASE_VIDEOS[1].lowBandwidthUrl}
            fallbackSrc={HERO_SHOWCASE_VIDEOS[1].sourceUrl}
            poster={HERO_SHOWCASE_VIDEOS[1].posterWebpUrl}
            ariaLabel={`ANJALI JEWELS ${HERO_SHOWCASE_VIDEOS[1].label} — New Arrivals Showcase`}
            focusY={50}
            aspectClass="aspect-[9/16]"
            maxWidthClass="max-w-[340px] sm:max-w-[380px]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {newArrivals.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Promotional Banner 2 — Luminous Blush-Champagne Concierge Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6">
        <div className="rounded-2xl bg-blush-peach-banner border border-[#B08B4F]/45 px-6 py-7 sm:px-10 sm:py-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-bold tracking-[0.26em] uppercase text-[#763140]">
              {config.promoBanner2.eyebrow}
            </p>
            <h2 className="font-serif text-[42px] sm:text-[56px] font-bold text-[#1E120B] leading-[1.08] [text-wrap:balance]">
              {config.promoBanner2.headline}
            </h2>
            <p className="text-sm sm:text-[15px] font-medium text-[#3D251C] leading-relaxed">
              {config.promoBanner2.supportingText}
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              navigateByDestination(config.promoBanner2.destination)
            }
            className="btn-dusty-rose px-7 py-3.5 rounded-[6px] text-xs sm:text-[13px] font-bold tracking-[0.18em] uppercase self-start lg:self-center shrink-0 cursor-pointer whitespace-nowrap"
          >
            {config.promoBanner2.ctaLabel}
          </button>
        </div>
      </section>

      {/* Best Sellers */}
      <section className="perf-section max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-11">
        {/* Homepage Promotional Video 3 — Before Best Sellers (Hero Video 3 · 9:16) */}
        <div className="mb-10 sm:mb-12">
          <ShowcaseVideo
            src={HERO_SHOWCASE_VIDEOS[2].streamUrl}
            lowBandwidthSrc={HERO_SHOWCASE_VIDEOS[2].lowBandwidthUrl}
            fallbackSrc={HERO_SHOWCASE_VIDEOS[2].sourceUrl}
            poster={HERO_SHOWCASE_VIDEOS[2].posterWebpUrl}
            ariaLabel={`ANJALI JEWELS ${HERO_SHOWCASE_VIDEOS[2].label} — Before Best Sellers Showcase`}
            focusY={50}
            aspectClass="aspect-[9/16]"
            maxWidthClass="max-w-[340px] sm:max-w-[380px]"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
          <div>
            <p className="text-xs font-bold tracking-[0.26em] uppercase text-[#763140] mb-1">
              COLLECTOR FAVOURITES
            </p>
            <h2 className="font-serif text-[48px] sm:text-[64px] lg:text-[72px] font-bold text-[#1E120B] leading-[1.06] [text-wrap:balance]">
              Best Sellers
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigateByDestination('best-sellers')}
            className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-bold tracking-[0.16em] uppercase text-[#1E120B] hover:text-[#8F3F50] self-start sm:self-end transition-colors cursor-pointer"
          >
            <span>Explore Best Sellers</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {bestSellers.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* The Heritage Chronicle — Luminous Blush-Champagne Editorial Block */}
      <section className="perf-section max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-11">
        <div className="rounded-2xl bg-blush-peach-banner border border-[#B08B4F]/45 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-5 aspect-[4/4] lg:aspect-auto bg-[#1E120B]">
            <img
              src="/uploads/images/webp/1796489557289_bbde654e.webp"
              alt="ANJALI JEWELS Royal Indian Bridal Styling"
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-center space-y-4">
            <p className="text-xs font-bold tracking-[0.26em] uppercase text-[#763140]">
              THE HERITAGE CHRONICLE
            </p>
            <h2 className="font-serif text-[44px] sm:text-[58px] lg:text-[66px] font-bold text-[#1E120B] leading-[1.08] [text-wrap:balance]">
              Inspired by Royal Indian Jewellery Traditions
            </h2>
            <p className="text-[15px] font-medium text-[#3D251C] leading-[1.75]">
              ANJALI JEWELS curates luxury artificial and imitation jewellery
              inspired by timeless Indian ceremonial silhouettes—bringing regal
              proportion, refined detailing, and effortless comfort to weddings
              and festive occasions.
            </p>
            <p className="text-[15px] font-medium text-[#3D251C]/90 leading-[1.75]">
              Presented from our boutique in Janakpuri, New Delhi, every Kundan
              collar, Polki-inspired choker, Temple Haar, bangle pair, and
              bridal jhumka is individually checked and thoughtfully packaged
              for direct pan-India dispatch.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate({ type: 'info', page: 'heritage' })}
                className="btn-dusty-rose px-6 py-3.5 text-xs sm:text-[13px] font-bold tracking-[0.18em] uppercase rounded-[6px] cursor-pointer"
              >
                Read Our Story
              </button>
              <button
                type="button"
                onClick={() => navigate({ type: 'info', page: 'contact' })}
                className="btn-royal-outline px-6 py-3.5 text-xs sm:text-[13px] font-bold tracking-[0.18em] uppercase rounded-[6px] cursor-pointer"
              >
                Visit &amp; Contact Boutique
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Editorial Campaign Showcase */}
      <section className="perf-section max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
        <div className="text-center max-w-2xl mx-auto mb-8">
          <p className="text-xs font-bold tracking-[0.26em] uppercase text-[#5E1928] mb-1.5">
            THE ROYAL LOOKBOOK
          </p>
          <h2 className="font-serif text-[48px] sm:text-[64px] lg:text-[72px] font-bold text-[#1E120B] leading-[1.06] [text-wrap:balance]">
            Celebrated Across Weddings &amp; Ceremonies
          </h2>
        </div>

        {/* Homepage Promotional Video 4 — Royal Lookbook (Hero Video 4 · 9:16) */}
        <div className="mb-8 sm:mb-10">
          <ShowcaseVideo
            src={HERO_SHOWCASE_VIDEOS[3].streamUrl}
            lowBandwidthSrc={HERO_SHOWCASE_VIDEOS[3].lowBandwidthUrl}
            fallbackSrc={HERO_SHOWCASE_VIDEOS[3].sourceUrl}
            poster={HERO_SHOWCASE_VIDEOS[3].posterWebpUrl}
            ariaLabel={`ANJALI JEWELS ${HERO_SHOWCASE_VIDEOS[3].label} — Royal Lookbook Showcase`}
            focusY={50}
            aspectClass="aspect-[9/16]"
            maxWidthClass="max-w-[340px] sm:max-w-[380px]"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              title: 'Bridal Muhurtham & Pheras',
              subtitle: 'Rajwada Pearl Kundan & Temple Haars',
              image: '/uploads/images/webp/1796489557561_e937e6bb.webp',
              dest: 'category:Heavy Bridal Necklaces',
            },
            {
              title: 'Sangeet & Cocktail Evenings',
              subtitle: 'Celestia Crystal & Midnight Éclet',
              image: '/uploads/images/webp/1796489557140_6b52759a.webp',
              dest: 'category:Statement Jewellery',
            },
            {
              title: 'Mehendi & Day Weddings',
              subtitle: 'Mint Maharani & Rang Mahal Navratan',
              image: '/uploads/images/webp/1796489557477_b7dc6ef5.webp',
              dest: 'category:Traditional Jewellery Sets',
            },
          ].map((card) => (
            <button
              key={card.title}
              type="button"
              onClick={() => navigateByDestination(card.dest)}
              className="group relative rounded-xl overflow-hidden aspect-[4/5] border border-[#B08B4F]/55 text-left bg-[#1E120B] shadow-[0_8px_22px_rgba(30,18,11,0.14)] cursor-pointer"
            >
              <img
                src={card.image}
                alt={card.title}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#190F0A]/92 via-[#190F0A]/26 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6">
                <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#F3D7AD]">
                  {card.subtitle}
                </p>
                <h3 className="font-serif text-[25px] sm:text-[27px] font-bold text-[#FFFBF4] mt-1 leading-snug">
                  {card.title}
                </h3>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Words From Our Royal Collectors — Genuine Owner-Moderated Reviews Only */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14 border-t border-[#8F6A3C]/30">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-bold tracking-[0.26em] uppercase text-[#763140] mb-1.5">
              AUTHENTIC COLLECTOR VOICES
            </p>
            <h2 className="font-serif text-[48px] sm:text-[64px] lg:text-[72px] font-bold text-[#1E120B] leading-[1.06] [text-wrap:balance]">
              Words From Our Royal Collectors
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!revName && user?.displayName) setRevName(user.displayName);
              setReviewFormOpen((prev) => !prev);
            }}
            className="btn-royal-outline px-5 py-2.5 rounded-[6px] text-xs font-bold tracking-[0.18em] uppercase self-start sm:self-end cursor-pointer"
          >
            {reviewFormOpen ? 'Close Review Form' : 'Share Your Experience'}
          </button>
        </div>

        {/* Review Submission Form (Moderated in Admin Atelier) */}
        {reviewFormOpen && (
          <form
            onSubmit={handleReviewSubmit}
            className="mb-8 bg-[#F8F1E6] border border-[#B08B4F]/55 rounded-2xl p-6 sm:p-8 space-y-4 max-w-2xl shadow-sm"
          >
            <h3 className="font-serif text-2xl font-bold text-[#1E120B]">
              Submit an Authentic Review
            </h3>
            <p className="text-xs sm:text-sm font-medium text-[#4A3326]">
              Reviews are published only after verification by the ANJALI JEWELS
              boutique team.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={revName}
                onChange={(e) => setRevName(e.target.value)}
                placeholder="Your Name *"
                className="px-3.5 py-2.5 rounded-md bg-white border border-[#B08B4F]/55 text-sm font-medium text-[#1E120B]"
              />
              <input
                type="text"
                maxLength={80}
                value={revCity}
                onChange={(e) => setRevCity(e.target.value)}
                placeholder="City (Optional)"
                className="px-3.5 py-2.5 rounded-md bg-white border border-[#B08B4F]/55 text-sm font-medium text-[#1E120B]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <select
                value={revProductId}
                onChange={(e) => setRevProductId(e.target.value)}
                className="px-3.5 py-2.5 rounded-md bg-white border border-[#B08B4F]/55 text-sm font-medium text-[#1E120B]"
              >
                <option value="">General Boutique Experience</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#4A3326]">
                  Rating:
                </span>
                <div className="flex items-center gap-1 text-[#B08B4F]">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRevRating(star)}
                      aria-label={`Rate ${star} out of 5`}
                      className="cursor-pointer"
                    >
                      <Star
                        className="w-5 h-5"
                        fill={star <= revRating ? 'currentColor' : 'none'}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <textarea
              required
              minLength={5}
              maxLength={1000}
              rows={3}
              value={revComment}
              onChange={(e) => setRevComment(e.target.value)}
              placeholder="Share how your ANJALI JEWELS piece looked and felt..."
              className="w-full px-3.5 py-2.5 rounded-md bg-white border border-[#B08B4F]/55 text-sm font-medium text-[#1E120B]"
            />

            <button
              type="submit"
              disabled={submittingReview}
              className="btn-dusty-rose px-6 py-3 disabled:opacity-60 text-xs font-bold tracking-[0.2em] uppercase rounded-[6px] cursor-pointer"
            >
              {submittingReview ? 'Submitting...' : 'Submit for Approval'}
            </button>
          </form>
        )}

        {reviews.length === 0 ? (
          <div className="surface-soft-beige border border-[#B08B4F]/50 rounded-2xl p-8 sm:p-10 text-center space-y-3 shadow-[0_3px_16px_rgba(30,18,11,0.08)]">
            <Sparkles
              className="w-7 h-7 text-[#8F3F50] mx-auto"
              strokeWidth={1.7}
            />
            <h3 className="font-serif text-[26px] sm:text-[28px] font-bold text-[#1E120B]">
              Authentic Reviews Published Only from Verified Patrons
            </h3>
            <p className="text-sm sm:text-[15px] font-medium text-[#4A3326] max-w-xl mx-auto leading-relaxed">
              ANJALI JEWELS never displays fabricated testimonials. Be among our
              first patrons to share an authentic review after experiencing our
              curated pieces.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {reviews.slice(0, 6).map((rev) => (
              <article
                key={rev.id}
                className="surface-soft-beige border border-[#B08B4F]/55 rounded-2xl p-6 flex flex-col justify-between gap-4 shadow-sm"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-0.5 text-[#8F3F50]">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className="w-4 h-4"
                          fill={i < rev.rating ? 'currentColor' : 'none'}
                        />
                      ))}
                    </div>
                    {rev.verifiedPurchase && (
                      <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#763140]">
                        Verified Purchase
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium text-[#1E120B] leading-relaxed">
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                </div>

                <div className="pt-3 border-t border-[#B08B4F]/35">
                  <p className="font-serif text-xl font-bold text-[#1E120B]">
                    {rev.customerName}
                  </p>
                  <p className="text-xs font-medium text-[#4A3326]">
                    {[rev.city, rev.productName].filter(Boolean).join(' · ')}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
