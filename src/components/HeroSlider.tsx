import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { HeroSlide } from '../types';

interface HeroSliderProps {
  slides?: HeroSlide[];
  onNavigateDestination?: (destination: string) => void;
}

const IMAGE_FALLBACK_MS = 6200;
const VIDEO_MAX_HOLD_MS = 14000;

export const HeroSlider: React.FC<HeroSliderProps> = ({
  slides: propSlides,
  onNavigateDestination: propNavigate,
}) => {
  const { config, navigateByDestination } = useStore();
  const slides = propSlides ?? config.heroSlides;
  const onNavigateDestination = propNavigate ?? navigateByDestination;
  const [activeIndex, setActiveIndex] = useState(0);
  const [isInView, setIsInView] = useState(true);
  const [videoReady, setVideoReady] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const touchStartX = useRef<number | null>(null);

  const count = slides.length;
  const safeIndex = count > 0 ? activeIndex % count : 0;
  const activeSlide = slides[safeIndex];

  const goNext = useCallback(() => {
    setVideoReady(false);
    setActiveIndex((prev) => (prev + 1) % Math.max(1, count));
  }, [count]);

  const goPrev = useCallback(() => {
    setVideoReady(false);
    setActiveIndex(
      (prev) => (prev - 1 + Math.max(1, count)) % Math.max(1, count)
    );
  }, [count]);

  const goTo = useCallback((idx: number) => {
    setVideoReady(false);
    setActiveIndex(idx);
  }, []);

  // Pause hero video automatically when scrolled out of viewport to keep page scrolling buttery smooth
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        setIsInView(Boolean(entry?.isIntersecting));
      },
      { threshold: 0.12 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Play ONLY the single active video when in view; pause immediately when scrolled past
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;

    if (!isInView) {
      vid.pause();
      return;
    }

    vid.muted = true;
    vid.currentTime = 0;
    const playPromise = vid.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Autoplay fallback: WebP poster image remains crisp and visible
      });
    }
  }, [safeIndex, isInView]);

  // Safety auto-advance timer (handles image slides or stalled video streams)
  useEffect(() => {
    if (count <= 1 || !isInView) return;
    const isVideoSlide =
      activeSlide?.mediaType === 'video' && Boolean(activeSlide.videoUrl);
    const delay = isVideoSlide ? VIDEO_MAX_HOLD_MS : IMAGE_FALLBACK_MS;
    const timer = window.setTimeout(goNext, delay);
    return () => window.clearTimeout(timer);
  }, [safeIndex, count, activeSlide, isInView, goNext]);

  if (!activeSlide) return null;

  const isVideo =
    activeSlide.mediaType === 'video' && Boolean(activeSlide.videoUrl);
  const posterSrc = activeSlide.posterWebpUrl || activeSlide.imageUrl;
  const focusY = activeSlide.subjectFocusY ?? 40;

  return (
    <section
      ref={sectionRef}
      aria-label="Featured ANJALI JEWELS Video Showcase"
      className="relative w-full overflow-hidden border-b border-[#B89A62]/45 bg-[#2A2018]"
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const delta = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
        if (Math.abs(delta) > 45) {
          if (delta < 0) goNext();
          else goPrev();
        }
        touchStartX.current = null;
      }}
    >
      {/* 1. UNOBSTRUCTED FULL-CLARITY HERO VIDEO STAGE (Zero text overlay or heavy dark scrim!) */}
      <div className="relative w-full h-[54vh] min-h-[340px] max-h-[600px] sm:h-[62vh] sm:max-h-[660px] lg:h-[68vh] lg:max-h-[700px] bg-[#241B14] overflow-hidden">
        {/* Instant WebP Poster Backdrop for immediate First Contentful Paint */}
        <img
          src={posterSrc}
          alt={activeSlide.title}
          fetchPriority={safeIndex === 0 ? 'high' : 'auto'}
          decoding="async"
          style={{ objectPosition: `50% ${focusY}%` }}
          className="absolute inset-0 w-full h-full object-cover"
        />

        {/* Single Active Lightweight WebM + Fast-Start MP4 Video (Never decodes multiple videos at once) */}
        {isVideo && (
          <video
            key={activeSlide.id}
            ref={videoRef}
            poster={posterSrc}
            autoPlay
            muted
            playsInline
            preload={safeIndex === 0 ? 'auto' : 'metadata'}
            onCanPlay={() => setVideoReady(true)}
            onEnded={goNext}
            onError={goNext}
            style={{ objectPosition: `50% ${focusY}%` }}
            className={`relative z-10 w-full h-full object-cover transition-opacity duration-300 ${
              videoReady ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {activeSlide.videoWebmUrl && (
              <source src={activeSlide.videoWebmUrl} type="video/webm" />
            )}
            <source src={activeSlide.videoUrl} type="video/mp4" />
          </video>
        )}

        {/* Minimal Edge Arrow Controls (Unobtrusive, never blocks centre jewellery) */}
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous showcase video"
              className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#34291F]/65 border border-[#B89A62]/70 text-[#F3E9D9] hover:bg-[#34291F] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next showcase video"
              className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#34291F]/65 border border-[#B89A62]/70 text-[#F3E9D9] hover:bg-[#34291F] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {/* 2. EDITORIAL BANNER TEXT & CONTROLS CLEANLY BELOW THE VIDEO */}
      <div className="w-full bg-[#EFE4D1] border-t border-[#B89A62]/45">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 flex flex-col md:flex-row md:items-center md:justify-between gap-4 sm:gap-6">
          <div className="max-w-2xl space-y-1.5">
            <p className="text-[11px] font-bold tracking-[0.28em] uppercase text-[#5E1928]">
              {activeSlide.eyebrow}
            </p>
            <h1 className="font-serif text-[26px] sm:text-[34px] lg:text-[40px] font-semibold text-[#1E120B] leading-[1.12]">
              {activeSlide.title}
            </h1>
            <p className="text-[13.5px] sm:text-[15px] text-[#3D251C]/90 leading-relaxed">
              {activeSlide.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between md:justify-end gap-4 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateDestination(activeSlide.destination)}
              className="btn-dusty-rose px-6 sm:px-7 py-3 text-[11px] sm:text-xs font-semibold tracking-[0.2em] uppercase rounded-[6px] cursor-pointer"
            >
              {activeSlide.ctaLabel}
            </button>

            {count > 1 && (
              <div
                className="flex items-center gap-2"
                role="tablist"
                aria-label="Hero video slides"
              >
                {slides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={idx === safeIndex}
                    aria-label={`View showcase video ${idx + 1}: ${slide.title}`}
                    onClick={() => goTo(idx)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === safeIndex
                        ? 'w-7 bg-[#34291F]'
                        : 'w-2 bg-[#34291F]/35 hover:bg-[#34291F]/65'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
