import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';

const CROSSFADE_MS = 1100;
const PRE_END_CROSSFADE_SEC = 0.95;
const IMAGE_FALLBACK_DURATION_MS = 6000;

export const HeroSlider: React.FC = () => {
  const { config, navigateByDestination } = useStore();
  const slides = config.heroSlides;

  const [activeIndex, setActiveIndex] = useState(0);
  const [outgoingIndex, setOutgoingIndex] = useState<number | null>(null);

  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const transitionLockedForRef = useRef<number | null>(null);
  const cleanupTimerRef = useRef<number | null>(null);

  const safeIndex = slides.length > 0 ? activeIndex % slides.length : 0;

  const goToSlide = useCallback(
    (nextIdx: number) => {
      if (slides.length <= 1) return;
      const normalizedNext =
        ((nextIdx % slides.length) + slides.length) % slides.length;
      if (normalizedNext === safeIndex) return;

      const prevIdx = safeIndex;
      transitionLockedForRef.current = null;
      setOutgoingIndex(prevIdx);
      setActiveIndex(normalizedNext);

      // Start the incoming video immediately so crossfade has zero black/blank frames
      const nextVideo = videoRefs.current[normalizedNext];
      if (nextVideo) {
        try {
          nextVideo.currentTime = 0;
          const p = nextVideo.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch {
          // Autoplay handled gracefully
        }
      }

      // Keep outgoing video smoothly playing during the entire 1.1s crossfade, then pause & rewind
      if (cleanupTimerRef.current) {
        window.clearTimeout(cleanupTimerRef.current);
      }
      cleanupTimerRef.current = window.setTimeout(() => {
        const oldVideo = videoRefs.current[prevIdx];
        if (oldVideo && prevIdx !== normalizedNext) {
          oldVideo.pause();
          try {
            oldVideo.currentTime = 0;
          } catch {
            // Ignore seek errors on unloaded media
          }
        }
        setOutgoingIndex((curr) => (curr === prevIdx ? null : curr));
      }, CROSSFADE_MS + 120);
    },
    [safeIndex, slides.length]
  );

  const handleNext = useCallback(() => {
    goToSlide((safeIndex + 1) % Math.max(1, slides.length));
  }, [goToSlide, safeIndex, slides.length]);

  const handlePrev = useCallback(() => {
    goToSlide(
      (safeIndex - 1 + Math.max(1, slides.length)) % Math.max(1, slides.length)
    );
  }, [goToSlide, safeIndex, slides.length]);

  // Ensure the active video plays smoothly on mount and slide changes
  useEffect(() => {
    if (slides.length === 0) return;
    const currentSlide = slides[safeIndex];
    const activeVideo = videoRefs.current[safeIndex];

    if (currentSlide?.mediaType === 'video' && activeVideo) {
      const p = activeVideo.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }

    // Fallback timer if a slide is an image or if a browser blocks video playback
    if (currentSlide?.mediaType !== 'video' && slides.length > 1) {
      const timer = window.setTimeout(() => {
        handleNext();
      }, IMAGE_FALLBACK_DURATION_MS);
      return () => window.clearTimeout(timer);
    }
  }, [safeIndex, slides, handleNext]);

  // Cleanup crossfade timeout on unmount
  useEffect(() => {
    return () => {
      if (cleanupTimerRef.current) {
        window.clearTimeout(cleanupTimerRef.current);
      }
    };
  }, []);

  if (slides.length === 0) return null;
  const current = slides[safeIndex];
  const nextPreloadIndex = (safeIndex + 1) % slides.length;

  return (
    <section
      aria-label="ANJALI JEWELS Featured Video Showcase"
      className="relative w-full overflow-hidden bg-[#1B100A]"
    >
      {/* Full-Bleed Edge-to-Edge 4-Video Hero Stage with Silky-Smooth 1.1s Soft Crossfades */}
      <div className="relative w-full h-[500px] sm:h-[580px] md:h-[640px] lg:h-[700px] overflow-hidden bg-[#1B100A]">
        {slides.map((slide, idx) => {
          const isActive = idx === safeIndex;
          const isOutgoing = idx === outgoingIndex;
          const isPreload = idx === nextPreloadIndex;
          const slideFocusY = slide.subjectFocusY ?? 40;
          const isVideo = slide.mediaType === 'video' && Boolean(slide.videoUrl);

          return (
            <div
              key={slide.id}
              aria-hidden={!isActive}
              className={`absolute inset-0 w-full h-full transition-opacity duration-[1100ms] ease-in-out will-change-[opacity] ${
                isActive
                  ? 'opacity-100 z-10'
                  : isOutgoing
                    ? 'opacity-100 z-[5] pointer-events-none'
                    : 'opacity-0 z-0 pointer-events-none'
              }`}
            >
              {isVideo ? (
                <video
                  ref={(el) => {
                    videoRefs.current[idx] = el;
                  }}
                  src={slide.videoUrl}
                  poster={slide.imageUrl || undefined}
                  autoPlay={idx === 0}
                  muted
                  playsInline
                  preload={isActive || isPreload ? 'auto' : 'metadata'}
                  style={{ objectPosition: `50% ${slideFocusY}%` }}
                  className="absolute inset-0 w-full h-full object-cover"
                  onTimeUpdate={(e) => {
                    if (idx !== safeIndex || slides.length <= 1) return;
                    const vid = e.currentTarget;
                    if (
                      Number.isFinite(vid.duration) &&
                      vid.duration > 1.5 &&
                      vid.duration - vid.currentTime <= PRE_END_CROSSFADE_SEC &&
                      transitionLockedForRef.current !== idx
                    ) {
                      transitionLockedForRef.current = idx;
                      handleNext();
                    }
                  }}
                  onEnded={() => {
                    if (idx !== safeIndex || slides.length <= 1) return;
                    if (transitionLockedForRef.current !== idx) {
                      transitionLockedForRef.current = idx;
                      handleNext();
                    }
                  }}
                />
              ) : (
                <img
                  src={slide.imageUrl}
                  alt={slide.title}
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  style={{ objectPosition: `50% ${slideFocusY}%` }}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              )}
            </div>
          );
        })}

        {/* Measured Luxury Contrast Scrim for Crisp Headline & Dark Maroon CTA Visibility */}
        <div
          aria-hidden="true"
          className="absolute inset-0 z-20 pointer-events-none bg-gradient-to-t from-[#190C0E]/88 via-[#190C0E]/32 to-[#190C0E]/16 md:bg-gradient-to-r md:from-[#190C0E]/78 md:via-[#190C0E]/28 md:to-[#190C0E]/8"
        />

        {/* Editorial Content Overlay */}
        <div className="relative z-30 h-full max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 pb-12 sm:pb-14 md:pb-16 flex flex-col justify-end md:justify-center">
          <div
            key={current.id}
            className="max-w-2xl text-center md:text-left mx-auto md:mx-0 transition-opacity duration-700 ease-in-out"
          >
            <p className="text-xs sm:text-[13px] font-bold tracking-[0.26em] uppercase text-[#F5D9B5] mb-2.5 drop-shadow-sm">
              {current.eyebrow}
            </p>
            <h2 className="font-serif text-[32px] sm:text-[46px] lg:text-[58px] font-bold text-[#FFFBF4] leading-[1.06] tracking-tight drop-shadow-[0_3px_14px_rgba(0,0,0,0.45)]">
              {current.title}
            </h2>
            <p className="mt-3.5 text-sm sm:text-base font-medium text-[#F5ECE0]/95 leading-relaxed max-w-xl mx-auto md:mx-0 drop-shadow-[0_1px_6px_rgba(0,0,0,0.4)]">
              {current.subtitle}
            </p>

            <div className="mt-6 sm:mt-8 flex flex-wrap items-center justify-center md:justify-start gap-3.5">
              <button
                type="button"
                onClick={() => navigateByDestination(current.destination)}
                className="btn-maroon px-8 sm:px-9 py-3.5 text-xs sm:text-[13px] font-bold tracking-[0.2em] uppercase rounded-[6px] cursor-pointer whitespace-nowrap"
              >
                {current.ctaLabel}
              </button>

              {slides.length > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="Previous showcase video"
                    className="w-11 h-11 rounded-[6px] bg-[#190C0E]/60 hover:bg-[#5E1928] border border-[#F5D9B5]/55 text-[#FFFBF4] flex items-center justify-center backdrop-blur-[2px] transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="Next showcase video"
                    className="w-11 h-11 rounded-[6px] bg-[#190C0E]/60 hover:bg-[#5E1928] border border-[#F5D9B5]/55 text-[#FFFBF4] flex items-center justify-center backdrop-blur-[2px] transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 4-Video Slide Indicator Dots */}
          {slides.length > 1 && (
            <div className="absolute bottom-5 inset-x-0 flex items-center justify-center gap-2.5">
              {slides.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => goToSlide(idx)}
                  aria-label={`Play showcase video ${idx + 1}: ${slide.title}`}
                  className={`h-2 rounded-full transition-all duration-500 cursor-pointer ${
                    idx === safeIndex
                      ? 'w-9 bg-[#F5D9B5]'
                      : 'w-2.5 bg-white/45 hover:bg-white/80'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
