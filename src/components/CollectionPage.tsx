import React, { useMemo, useState } from 'react';
import { ArrowLeft, Heart, Search, SlidersHorizontal } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CATEGORY_ORDER } from '../data/catalogue';
import type { CollectionFilter } from '../types';
import { ProductCard } from './ProductCard';

interface CollectionPageProps {
  mode: 'collection' | 'search' | 'wishlist';
  filter?: CollectionFilter;
  title: string;
  subtitle?: string;
  searchQuery?: string;
}

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'name-asc';

export const CollectionPage: React.FC<CollectionPageProps> = ({
  mode,
  filter = 'all',
  title,
  subtitle,
  searchQuery = '',
}) => {
  const { products, wishlist, navigate, navigateByDestination } = useStore();
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedStyle, setSelectedStyle] = useState<string>('all');

  const baseList = useMemo(() => {
    if (mode === 'wishlist') {
      return products.filter((p) => wishlist.includes(p.id));
    }
    if (mode === 'search') {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return products;
      return products.filter((p) =>
        `${p.name} ${p.category} ${p.code} ${p.style || ''} ${p.occasions || ''} ${p.shortDescription} ${p.fullDescription}`
          .toLowerCase()
          .includes(q)
      );
    }
    if (filter === 'all') return products;
    if (filter === 'featured') return products.filter((p) => p.isFeatured);
    if (filter === 'new-arrivals') return products.filter((p) => p.isNewArrival);
    if (filter === 'best-sellers') return products.filter((p) => p.isBestSeller);
    return products.filter((p) => p.category === filter);
  }, [filter, mode, products, searchQuery, wishlist]);

  const categoryFilteredList = useMemo(() => {
    if (mode === 'collection' && filter === 'all' && selectedCategory !== 'all') {
      return baseList.filter((p) => p.category === selectedCategory);
    }
    return baseList;
  }, [baseList, filter, mode, selectedCategory]);

  // Dynamic subcategories (styles) derived cleanly from products in the active category
  const availableStyles = useMemo(() => {
    const styles = new Set<string>();
    categoryFilteredList.forEach((p) => {
      if (p.style?.trim()) styles.add(p.style.trim());
    });
    return Array.from(styles).sort((a, b) => a.localeCompare(b));
  }, [categoryFilteredList]);

  const displayedProducts = useMemo(() => {
    const filtered =
      selectedStyle !== 'all'
        ? categoryFilteredList.filter((p) => p.style?.trim() === selectedStyle)
        : categoryFilteredList;

    const copy = [...filtered];
    if (sortBy === 'price-asc') {
      copy.sort((a, b) => a.sellingPrice - b.sellingPrice);
    } else if (sortBy === 'price-desc') {
      copy.sort((a, b) => b.sellingPrice - a.sellingPrice);
    } else if (sortBy === 'name-asc') {
      copy.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      copy.sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
    }
    return copy;
  }, [categoryFilteredList, selectedStyle, sortBy]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <button
        type="button"
        onClick={() => navigate({ type: 'home' })}
        className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.18em] uppercase text-[#4E3625] hover:text-[#5E1928] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Boutique</span>
      </button>

      <div className="border-b border-[#8F6A3C]/40 pb-6 mb-7 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-[0.26em] uppercase text-[#5E1928] mb-1">
            ANJALI JEWELS ARCHIVE
          </p>
          <h1 className="font-serif text-[32px] sm:text-[44px] font-bold text-[#1E120B] leading-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="text-sm font-medium text-[#4A3326] mt-1.5">
              {subtitle}
            </p>
          )}
        </div>

        <div className="flex items-center gap-3 self-start md:self-end">
          <span className="text-xs font-bold text-[#4A3326] tabular-nums">
            {displayedProducts.length}{' '}
            {displayedProducts.length === 1 ? 'Masterpiece' : 'Masterpieces'}
          </span>
          <div className="inline-flex items-center gap-2 px-3 py-2 rounded-[6px] bg-blush-peach-banner border border-[#B08B4F]/55">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#5E1928]" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort jewellery"
              className="bg-transparent text-xs font-bold text-[#1E120B] focus:outline-none cursor-pointer"
            >
              <option value="featured">Curated Order</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name-asc">Name: A to Z</option>
            </select>
          </div>
        </div>
      </div>

      {/* Category Filter Bar — Organized Category-Wise Navigation (Meesho-Style) */}
      {mode === 'collection' && filter === 'all' && (
        <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-3">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setSelectedStyle('all');
            }}
            className={`px-4 py-2.5 rounded-[6px] text-xs font-bold tracking-[0.14em] uppercase whitespace-nowrap cursor-pointer transition-colors ${
              selectedCategory === 'all'
                ? 'bg-[#5E1928] text-[#FFFBF4] shadow-sm'
                : 'bg-blush-peach-banner border border-[#B08B4F]/55 text-[#1E120B] hover:border-[#5E1928]'
            }`}
          >
            All Categories ({products.length})
          </button>
          {CATEGORY_ORDER.map((cat) => {
            const count = products.filter((p) => p.category === cat).length;
            if (count === 0) return null;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setSelectedStyle('all');
                }}
                className={`px-4 py-2.5 rounded-[6px] text-xs font-bold tracking-[0.12em] uppercase whitespace-nowrap cursor-pointer transition-colors ${
                  selectedCategory === cat
                    ? 'bg-[#5E1928] text-[#FFFBF4] shadow-sm'
                    : 'bg-blush-peach-banner border border-[#B08B4F]/55 text-[#1E120B] hover:border-[#5E1928]'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Subcategory / Design Style Filter Bar */}
      {mode === 'collection' && availableStyles.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-5">
          <span className="text-[11px] font-bold tracking-[0.16em] uppercase text-[#5E1928] shrink-0 pr-1">
            Subcategory:
          </span>
          <button
            type="button"
            onClick={() => setSelectedStyle('all')}
            className={`px-3 py-1.5 rounded-[5px] text-[11px] font-bold tracking-[0.1em] uppercase whitespace-nowrap cursor-pointer transition-colors ${
              selectedStyle === 'all'
                ? 'bg-[#2E1910] text-[#FFFBF4]'
                : 'bg-[#F8F1E6] border border-[#B08B4F]/50 text-[#1E120B] hover:border-[#5E1928]'
            }`}
          >
            All Styles
          </button>
          {availableStyles.map((style) => (
            <button
              key={style}
              type="button"
              onClick={() => setSelectedStyle(style)}
              className={`px-3 py-1.5 rounded-[5px] text-[11px] font-bold tracking-[0.08em] uppercase whitespace-nowrap cursor-pointer transition-colors ${
                selectedStyle === style
                  ? 'bg-[#2E1910] text-[#FFFBF4]'
                  : 'bg-[#F8F1E6] border border-[#B08B4F]/50 text-[#1E120B] hover:border-[#5E1928]'
              }`}
            >
              {style}
            </button>
          ))}
        </div>
      )}

      {displayedProducts.length === 0 ? (
        <div className="max-w-lg mx-auto bg-blush-peach-banner border border-[#B08B4F]/55 rounded-2xl p-10 text-center my-10 space-y-4">
          {mode === 'wishlist' ? (
            <Heart className="w-9 h-9 text-[#5E1928] mx-auto" />
          ) : (
            <Search className="w-9 h-9 text-[#5E1928] mx-auto" />
          )}
          <h2 className="font-serif text-2xl font-bold text-[#1E120B]">
            {mode === 'wishlist'
              ? 'Your Royal Wishlist is Empty'
              : 'No Matching Creations Found'}
          </h2>
          <p className="text-sm font-medium text-[#3D251C] leading-relaxed">
            {mode === 'wishlist'
              ? 'Tap the Wishlist button on any ANJALI JEWELS piece to save your favourite bridal or festive designs.'
              : 'Try a broader keyword such as Kundan, Temple, Polki, Jhumkas, Choker, or Bridal.'}
          </p>
          <button
            type="button"
            onClick={() => navigateByDestination('all')}
            className="btn-maroon px-6 py-3 text-xs font-bold tracking-[0.2em] uppercase rounded-[6px] cursor-pointer"
          >
            Browse All {products.length} Pieces
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          {displayedProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
};
