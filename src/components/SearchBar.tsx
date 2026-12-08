import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Loader2,
  MessageCircle,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppUrl, formatINR } from '../data/storefrontConfig';

interface SearchBarProps {
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

interface VisualMatchItem {
  productId: string;
  confidence: number;
  reason: string;
}

interface VisualSearchResult {
  visualSummary: string;
  detectedType: string;
  matches: VisualMatchItem[];
}

export const SearchBar: React.FC<SearchBarProps> = ({ inputRef }) => {
  const { products, config, navigate } = useStore();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);

  // Real AI Visual Search Modal State
  const [cameraOpen, setCameraOpen] = useState(false);
  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);
  const [uploadedMime, setUploadedMime] = useState<string>('image/jpeg');
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [stylingNote, setStylingNote] = useState('');
  const [searchingVisual, setSearchingVisual] = useState(false);
  const [visualError, setVisualError] = useState<string | null>(null);
  const [visualResult, setVisualResult] = useState<VisualSearchResult | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) =>
        `${p.name} ${p.category} ${p.code} ${p.style || ''} ${p.shortDescription}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 5);
  }, [products, query]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setFocused(false);
    navigate({ type: 'search', query: trimmed });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);
    setUploadedMime(file.type || 'image/jpeg');
    setVisualResult(null);
    setVisualError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRunVisualSearch = async () => {
    if (!uploadedPreview) return;
    setSearchingVisual(true);
    setVisualError(null);
    setVisualResult(null);
    try {
      const response = await fetch('/api/ai/visual-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: uploadedPreview,
          mimeType: uploadedMime,
          hint: stylingNote.trim() || undefined,
          catalogue: products.map((p) => ({
            id: p.id,
            code: p.code,
            name: p.name,
            category: p.category,
            shortDescription: p.shortDescription,
            style: p.style,
          })),
        }),
      });
      const data = (await response.json()) as VisualSearchResult & {
        error?: string;
      };
      if (!response.ok) {
        setVisualError(
          data.error ||
            'Could not complete visual matching right now. Please try WhatsApp concierge.'
        );
        return;
      }
      setVisualResult({
        visualSummary: data.visualSummary || 'Visual analysis complete.',
        detectedType: data.detectedType || 'Indian Occasion Jewellery',
        matches: Array.isArray(data.matches) ? data.matches : [],
      });
    } catch {
      setVisualError(
        'Network error during visual search. You may retry or send your photo on WhatsApp.'
      );
    } finally {
      setSearchingVisual(false);
    }
  };

  const matchedProducts = useMemo(() => {
    if (!visualResult) return [];
    const byId = new Map(products.map((p) => [p.id, p]));
    return visualResult.matches
      .map((m) => {
        const product = byId.get(m.productId);
        return product ? { product, match: m } : null;
      })
      .filter(
        (
          item
        ): item is { product: (typeof products)[number]; match: VisualMatchItem } =>
          item !== null
      );
  }, [products, visualResult]);

  const whatsappConciergeMessage = `Hello ANJALI JEWELS! I have a reference outfit/jewellery photo${
    uploadedFileName ? ` (${uploadedFileName})` : ''
  } that I will share right here on WhatsApp.${
    stylingNote.trim() ? ` Looking for: ${stylingNote.trim()}.` : ''
  } Could your Janakpuri boutique team suggest matching pieces from your collection?`;

  return (
    <>
      <div className="w-full max-w-2xl mx-auto px-4 pt-5 pb-3 relative z-30">
        <form onSubmit={handleSearchSubmit} className="relative">
          <Search
            className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-[#34291F] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.7}
          />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onFocus={() => setFocused(true)}
            onBlur={() => window.setTimeout(() => setFocused(false), 180)}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Bridal Sets, Kundan, Temple Haar, Jhumkas, Chokers..."
            aria-label="Search ANJALI JEWELS catalogue"
            className="w-full pl-11 pr-20 py-3 rounded-lg surface-soft-beige border border-[#8F6E43]/55 text-sm text-[#2A1B12] placeholder:text-[#634C3A] focus:outline-none focus:border-[#3E271A] shadow-[0_2px_10px_rgba(42,27,18,0.07)] transition-colors"
          />

          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="p-1.5 text-[#75685A] hover:text-[#34291F] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setCameraOpen(true)}
              aria-label="Visual jewellery & outfit search"
              title="Visual Search"
              className="p-2 rounded-md text-[#34291F] hover:bg-[#D9A69A]/35 transition-colors cursor-pointer"
            >
              <Camera
                className="w-4 h-4 sm:w-[18px] sm:h-[18px]"
                strokeWidth={1.7}
              />
            </button>
          </div>
        </form>

        {/* Live Search Suggestions Dropdown */}
        {focused && suggestions.length > 0 && (
          <div className="absolute left-4 right-4 mt-2 rounded-xl bg-[#F8F1E5] border border-[#B89A62]/60 shadow-xl overflow-hidden divide-y divide-[#B89A62]/25">
            {suggestions.map((product) => (
              <button
                key={product.id}
                type="button"
                onMouseDown={() => {
                  setFocused(false);
                  navigate({ type: 'product', productId: product.id });
                }}
                className="w-full px-4 py-3 flex items-center gap-3.5 text-left hover:bg-[#F3E9D9] transition-colors cursor-pointer"
              >
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  className="w-11 h-12 rounded-md object-cover shrink-0 bg-[#DFD0BE]"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-serif text-lg font-semibold text-[#34291F] truncate">
                    {product.name}
                  </p>
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#75685A] truncate">
                    {product.category} · {product.code}
                  </p>
                </div>
                <span className="text-sm font-semibold text-[#34291F] tabular-nums shrink-0">
                  {formatINR(product.sellingPrice)}
                </span>
              </button>
            ))}
            <button
              type="button"
              onMouseDown={() => {
                setFocused(false);
                navigate({ type: 'search', query: query.trim() });
              }}
              className="w-full py-2.5 text-center text-xs font-semibold tracking-[0.18em] uppercase text-[#34291F] hover:bg-[#D9A69A]/35 cursor-pointer"
            >
              View All Results for &ldquo;{query.trim()}&rdquo;
            </button>
          </div>
        )}
      </div>

      {/* Real AI Visual Search Modal */}
      {cameraOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#34291F]/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Visual Jewellery Search"
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#F8F1E5] border border-[#B89A62]/65 rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold tracking-[0.26em] uppercase text-[#B89A62]">
                  VISUAL CATALOGUE SEARCH
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#34291F] mt-0.5">
                  Find Matching ANJALI JEWELS Pieces
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCameraOpen(false)}
                aria-label="Close visual search"
                className="p-1.5 text-[#75685A] hover:text-[#34291F] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-[#75685A] leading-relaxed">
              Upload a photo of a jewellery silhouette, bridal lehenga, or silk
              saree. Our visual matcher compares it directly against all{' '}
              {products.length} pieces in the ANJALI JEWELS archive.
            </p>

            {/* Upload Area */}
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
              {uploadedPreview ? (
                <div className="relative rounded-xl overflow-hidden border border-[#B89A62]/55 bg-[#F3E9D9]">
                  <img
                    src={uploadedPreview}
                    alt="Uploaded visual reference"
                    className="w-full max-h-56 object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setUploadedPreview(null);
                      setUploadedFileName('');
                      setVisualResult(null);
                      setVisualError(null);
                    }}
                    className="absolute top-2.5 right-2.5 p-1.5 rounded-md bg-[#34291F]/85 text-[#F3E9D9] cursor-pointer"
                    aria-label="Remove uploaded image"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-8 px-4 rounded-xl border border-dashed border-[#B89A62] bg-[#F3E9D9]/80 hover:bg-[#F3E9D9] transition-colors flex flex-col items-center gap-2 text-center cursor-pointer"
                >
                  <Upload
                    className="w-6 h-6 text-[#34291F]"
                    strokeWidth={1.6}
                  />
                  <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#34291F]">
                    Upload Jewellery or Outfit Photo
                  </span>
                  <span className="text-[11px] text-[#75685A]">
                    JPG, PNG, or WebP · Max 4 MB
                  </span>
                </button>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#75685A] mb-1.5">
                Styling Preference (Optional)
              </label>
              <input
                type="text"
                value={stylingNote}
                onChange={(e) => setStylingNote(e.target.value)}
                placeholder="e.g., Bridal emerald Kundan, pastel choker, heavy temple jhumkas..."
                className="w-full px-3.5 py-2.5 rounded-md bg-[#F3E9D9] border border-[#B89A62]/55 text-sm text-[#34291F] focus:outline-none focus:border-[#34291F]"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                disabled={!uploadedPreview || searchingVisual}
                onClick={() => void handleRunVisualSearch()}
                className="flex-1 py-3 px-5 bg-[#34291F] hover:bg-[#241C14] disabled:opacity-45 text-[#F3E9D9] text-xs font-semibold tracking-[0.2em] uppercase rounded-md transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {searchingVisual ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Searching Archive...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-[#B89A62]" />
                    <span>Search Visually</span>
                  </>
                )}
              </button>

              <a
                href={buildWhatsAppUrl(
                  config.contact.whatsapp,
                  whatsappConciergeMessage
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-3 border border-[#34291F] text-[#34291F] hover:bg-[#34291F] hover:text-[#F3E9D9] text-xs font-semibold tracking-[0.16em] uppercase rounded-md transition-colors inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Ask Stylist</span>
              </a>
            </div>

            {visualError && (
              <div className="p-3.5 rounded-lg bg-[#D9A69A]/35 border border-[#34291F]/25 text-xs text-[#34291F]">
                {visualError}
              </div>
            )}

            {/* Real Visual Match Results */}
            {visualResult && (
              <div className="space-y-4 pt-3 border-t border-[#B89A62]/40">
                <div className="p-4 rounded-xl bg-[#D9A69A]/40 border border-[#B89A62]/45 space-y-1">
                  <p className="text-[10px] font-semibold tracking-[0.22em] uppercase text-[#34291F]">
                    DETECTED STYLE: {visualResult.detectedType}
                  </p>
                  <p className="text-xs sm:text-sm text-[#34291F]/90 leading-relaxed">
                    {visualResult.visualSummary}
                  </p>
                </div>

                {matchedProducts.length === 0 ? (
                  <p className="text-xs text-[#75685A] text-center py-4">
                    No direct catalogue matches found. Try a clearer photo or
                    connect with our Janakpuri boutique team on WhatsApp.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {matchedProducts.map(({ product, match }) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => {
                          setCameraOpen(false);
                          navigate({ type: 'product', productId: product.id });
                        }}
                        className="flex items-start gap-3 p-3 rounded-xl bg-[#D9A69A]/55 hover:bg-[#D9A69A]/80 border border-[#B89A62]/50 text-left transition-colors cursor-pointer"
                      >
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          className="w-16 h-20 rounded-md object-cover shrink-0 bg-[#34291F]/10"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[10px] uppercase tracking-[0.14em] text-[#34291F]/75 truncate">
                              {product.code}
                            </p>
                            <span className="text-[10px] font-semibold text-[#34291F] bg-[#F3E9D9]/85 px-1.5 py-0.5 rounded tabular-nums">
                              {Math.round(
                                Math.min(1, Math.max(0, match.confidence)) * 100
                              )}
                              % match
                            </span>
                          </div>
                          <p className="font-serif text-lg font-semibold text-[#34291F] leading-tight truncate">
                            {product.name}
                          </p>
                          <p className="text-xs font-semibold text-[#34291F] tabular-nums">
                            {formatINR(product.sellingPrice)}
                          </p>
                          <p className="text-[11px] text-[#34291F]/80 line-clamp-2 leading-snug">
                            {match.reason}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
