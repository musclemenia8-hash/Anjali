import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { HeroSlide } from '../types';

interface HeroSliderProps {
  slides?: HeroSlide[];
  onNavigateDestination?: (destination: string) => void;
}

type PlaybackStatus = 'loading' | 'playing' | 'paused' | 'fallback';

const SLIDE_INTERVAL_MS = 6000;
const CROSSFADE_DURATION_MS = 700;
const NEXT_PRELOAD_DELAY_MS = 1400;
const NEXT_PRELOAD_DELAY_2G_MS = 2000;
const MAX_NEXT_BUFFER_WAIT_MS = 2200;
const MIN_SEAMLESS_DURATION_SEC = (SLIDE_INTERVAL_MS + CROSSFADE_DURATION_MS + 150) / 1000;

function detectLowBandwidth(): boolean {
  if (typeof navigator === 'undefined') return false;
  const conn = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  if (!conn) return false;
  return Boolean(
    conn.saveData ||
      conn.effectiveType === 'slow-2g' ||
      conn.effectiveType === '2g'
  );
}

function getSlideVideoCandidates(
  slide: HeroSlide,
  lowBandwidth: boolean
): string[] {
  const raw = lowBandwidth
    ? [slide.lowBandwidthVideoUrl, slide.videoUrl, slide.sourceVideoUrl]
    : [slide.videoUrl, slide.sourceVideoUrl, slide.lowBandwidthVideoUrl];
  const unique: string[] = [];
  for (const url of raw) {
    if (url && !unique.includes(url)) {
      unique.push(url);
    }
  }
  return unique;
}

function applySafePlaybackRate(vid: HTMLVideoElement): void {
  const dur = vid.duration;
  if (Number.isFinite(dur) && dur > 0.5 && dur < MIN_SEAMLESS_DURATION_SEC) {
    // Smooth cinematic slow-glide so a shorter fallback never ends or restarts inside the 6s slot
    vid.playbackRate = Math.max(0.65, dur / (MIN_SEAMLESS_DURATION_SEC + 0.1));
  } else if (vid.playbackRate !== 1) {
    vid.playbackRate = 1;
  }
}

const HeroSliderInner: React.FC<HeroSliderProps> = ({
  slides: propSlides,
  onNavigateDestination: propNavigate,
}) => {
  const { config, navigateByDestination } = useStore();
  const rawSlides = propSlides ?? config.heroSlides;
  const onNavigateDestination = propNavigate ?? navigateByDestination;

  // Stabilize slide identity so unrelated cloud config refreshes with identical URLs never restart playback
  const slidesSignature = rawSlides
    .map(
      (s) =>
        `${s.id}|${s.mediaType}|${s.videoUrl ?? ''}|${s.lowBandwidthVideoUrl ?? ''}|${s.sourceVideoUrl ?? ''}|${s.posterWebpUrl ?? ''}|${s.title}`
    )
    .join(';;');

  const slides = useMemo(() => rawSlides, [slidesSignature]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [exitingIndex, setExitingIndex] = useState<number | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [cycleId, setCycleId] = useState(0);
  const [playbackStatus, setPlaybackStatus] = useState<PlaybackStatus>('loading');
  const [isInView, setIsInView] = useState(true);
  const [isPageVisible, setIsPageVisible] = useState(
    typeof document === 'undefined' ? true : !document.hidden
  );
  const [lowBandwidth] = useState<boolean>(() => detectLowBandwidth());

  // Progressive one-time mounting: mount ONLY active slide initially, then preload ONLY next slide
  const [mountedIds, setMountedIds] = useState<Record<string, boolean>>(() => {
    const firstId = slides[0]?.id;
    return firstId ? { [firstId]: true } : {};
  });
  const [preloadingId, setPreloadingId] = useState<string | null>(null);
  const [readyMap, setReadyMap] = useState<Record<string, boolean>>({});
  const [errorMap, setErrorMap] = useState<Record<string, boolean>>({});
  const [sourceAttemptMap, setSourceAttemptMap] = useState<Record<string, number>>({});

  // Single-controller refs (no overlapping timers, no stale closures, no unintended restarts)
  const sectionRef = useRef<HTMLElement | null>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const touchStartX = useRef<number | null>(null);

  const slidesRef = useRef<HeroSlide[]>(slides);
  slidesRef.current = slides;

  const count = slides.length;
  const safeIndex = count > 0 ? activeIndex % count : 0;
  const nextIndex = count > 1 ? (safeIndex + 1) % count : safeIndex;
  const activeSlide = slides[safeIndex];
  const canPlay = isInView && isPageVisible;

  const activeIndexRef = useRef(safeIndex);
  activeIndexRef.current = safeIndex;

  const exitingIndexRef = useRef<number | null>(exitingIndex);
  exitingIndexRef.current = exitingIndex;

  const canPlayRef = useRef(canPlay);
  canPlayRef.current = canPlay;

  const readyMapRef = useRef(readyMap);
  readyMapRef.current = readyMap;

  const errorMapRef = useRef(errorMap);
  errorMapRef.current = errorMap;

  const startedCycleRef = useRef<number>(-1);
  const cycleIdRef = useRef<number>(0);
  const sourceAttemptRef = useRef<Record<string, number>>({});
  const pendingTransitionIndexRef = useRef<number | null>(null);

  // Authoritative timer refs — every timer is cleared before being re-created
  const advanceTimerRef = useRef<number | null>(null);
  const bufferWaitTimerRef = useRef<number | null>(null);
  const crossfadeCleanupRef = useRef<number | null>(null);
  const cueResetTimerRef = useRef<number | null>(null);
  const preloadTimerRef = useRef<number | null>(null);

  // Exact 6-second interval accounting across viewport/tab pause & resume
  const remainingMsRef = useRef<number>(SLIDE_INTERVAL_MS);
  const slotStartWallMsRef = useRef<number | null>(null);

  const clearTimer = (ref: React.MutableRefObject<number | null>) => {
    if (ref.current !== null) {
      window.clearTimeout(ref.current);
      ref.current = null;
    }
  };

  const clearAdvanceTimers = useCallback(() => {
    clearTimer(advanceTimerRef);
    clearTimer(bufferWaitTimerRef);
    pendingTransitionIndexRef.current = null;
  }, []);

  const safePlayVideo = useCallback(
    (vid: HTMLVideoElement, slideId: string, resetToStart: boolean) => {
      vid.muted = true;
      vid.defaultMuted = true;
      applySafePlaybackRate(vid);

      if (resetToStart) {
        try {
          if (vid.readyState >= 1 && vid.currentTime > 0.12) {
            vid.currentTime = 0;
          }
        } catch {
          // Ignore seek errors before metadata is loaded
        }
      }

      if (!vid.paused && !vid.ended) {
        if (slidesRef.current[activeIndexRef.current]?.id === slideId) {
          setPlaybackStatus('playing');
        }
        return;
      }

      try {
        const playPromise = vid.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              if (slidesRef.current[activeIndexRef.current]?.id === slideId) {
                setPlaybackStatus('playing');
              }
            })
            .catch(() => {
              // Autoplay restriction or transient abort: crisp WebP poster remains visible,
              // and onCanPlay will retry automatically once buffered.
              if (slidesRef.current[activeIndexRef.current]?.id === slideId) {
                setPlaybackStatus(vid.readyState >= 2 ? 'fallback' : 'loading');
              }
            });
        }
      } catch {
        if (slidesRef.current[activeIndexRef.current]?.id === slideId) {
          setPlaybackStatus('fallback');
        }
      }
    },
    []
  );

  // Single authoritative transition handler (pure state transitions, never invoked inside state updaters)
  const transitionToIndex = useCallback(
    (targetIdx: number) => {
      const list = slidesRef.current;
      const total = list.length;
      if (total <= 1) return;

      const currentIdx = activeIndexRef.current % total;
      const normalized = ((targetIdx % total) + total) % total;
      if (normalized === currentIdx) return;

      clearAdvanceTimers();
      clearTimer(preloadTimerRef);
      clearTimer(crossfadeCleanupRef);
      clearTimer(cueResetTimerRef);

      // If an earlier exiting slide was still mid-fade (e.g. rapid manual clicks), pause & cue it now
      const priorExitingIdx = exitingIndexRef.current;
      if (
        priorExitingIdx !== null &&
        priorExitingIdx !== currentIdx &&
        priorExitingIdx !== normalized
      ) {
        const priorSlide = list[priorExitingIdx];
        const priorVid = priorSlide ? videoRefs.current[priorSlide.id] : null;
        if (priorVid) {
          priorVid.pause();
          try {
            if (priorVid.readyState >= 1) priorVid.currentTime = 0;
          } catch {
            // Ignore
          }
        }
      }

      const incomingSlide = list[normalized];
      const outgoingSlide = list[currentIdx];

      // Ensure incoming slide video element is mounted immediately
      if (incomingSlide?.id) {
        setMountedIds((prev) =>
          prev[incomingSlide.id] ? prev : { ...prev, [incomingSlide.id]: true }
        );
      }

      // Reset interval accounting to full 6.000s for the incoming slide
      remainingMsRef.current = SLIDE_INTERVAL_MS;
      slotStartWallMsRef.current = null;

      // Advance cycle ID synchronously so playback effect never double-seeks an already-started video
      const nextCycle = cycleIdRef.current + 1;
      cycleIdRef.current = nextCycle;

      // Update active refs synchronously before kicking off incoming video
      activeIndexRef.current = normalized;
      exitingIndexRef.current = currentIdx;

      setExitingIndex(currentIdx);
      setActiveIndex(normalized);
      setIsTransitioning(true);
      setPreloadingId(null);
      setCycleId(nextCycle);

      // Pre-start incoming video immediately if already mounted & buffered so crossfade begins in motion
      if (
        incomingSlide &&
        incomingSlide.mediaType === 'video' &&
        !errorMapRef.current[incomingSlide.id] &&
        canPlayRef.current
      ) {
        const incomingVid = videoRefs.current[incomingSlide.id];
        if (incomingVid) {
          startedCycleRef.current = nextCycle;
          safePlayVideo(incomingVid, incomingSlide.id, true);
        } else {
          setPlaybackStatus('loading');
        }
      } else {
        setPlaybackStatus('fallback');
      }

      // After crossfade completes, hide outgoing slide and quietly pause + cue it to 0:00 off-screen
      crossfadeCleanupRef.current = window.setTimeout(() => {
        crossfadeCleanupRef.current = null;
        exitingIndexRef.current = null;
        setExitingIndex(null);
        setIsTransitioning(false);

        if (outgoingSlide) {
          const outgoingVid = videoRefs.current[outgoingSlide.id];
          const currentlyActiveId = slidesRef.current[activeIndexRef.current]?.id;
          if (outgoingVid && outgoingSlide.id !== currentlyActiveId) {
            outgoingVid.pause();
            // Reset currentTime to 0 after outgoing layer is hidden (z-0 opacity-0) so next loop starts instantaneously
            cueResetTimerRef.current = window.setTimeout(() => {
              cueResetTimerRef.current = null;
              const latestActiveId = slidesRef.current[activeIndexRef.current]?.id;
              if (outgoingSlide.id !== latestActiveId) {
                try {
                  if (outgoingVid.readyState >= 1) {
                    outgoingVid.currentTime = 0;
                  }
                } catch {
                  // Ignore
                }
              }
            }, 80);
          }
        }
      }, CROSSFADE_DURATION_MS + 60);
    },
    [clearAdvanceTimers, safePlayVideo]
  );

  const goNext = useCallback(() => {
    transitionToIndex(activeIndexRef.current + 1);
  }, [transitionToIndex]);

  const goPrev = useCallback(() => {
    transitionToIndex(activeIndexRef.current - 1);
  }, [transitionToIndex]);

  const goTo = useCallback(
    (idx: number) => {
      transitionToIndex(idx);
    },
    [transitionToIndex]
  );

  // Cleanup all timers on unmount
  useEffect(() => {
    return () => {
      clearAdvanceTimers();
      clearTimer(crossfadeCleanupRef);
      clearTimer(cueResetTimerRef);
      clearTimer(preloadTimerRef);
    };
  }, [clearAdvanceTimers]);

  // Pause hero playback when browser tab is hidden to conserve mobile CPU/battery
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibility = () => setIsPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', handleVisibility);
    return () =>
      document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  // Pause hero playback cleanly when scrolled out of viewport (without restarting on return)
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        setIsInView(Boolean(entry?.isIntersecting));
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const activeSlideId = activeSlide?.id ?? '';
  const activeIsMounted = Boolean(activeSlideId && mountedIds[activeSlideId]);
  const activeHasError = Boolean(activeSlideId && errorMap[activeSlideId]);

  // Progressive preloading: mount & buffer ONLY the single next slide well before 6s finishes
  useEffect(() => {
    clearTimer(preloadTimerRef);
    const list = slidesRef.current;
    const active = list[safeIndex];
    if (active?.id) {
      setMountedIds((prev) =>
        prev[active.id] ? prev : { ...prev, [active.id]: true }
      );
    }

    if (list.length <= 1 || !canPlay) return;
    const upcoming = list[nextIndex];
    if (!upcoming || upcoming.id === active?.id || upcoming.mediaType !== 'video') {
      return;
    }

    preloadTimerRef.current = window.setTimeout(() => {
      preloadTimerRef.current = null;
      setMountedIds((prev) =>
        prev[upcoming.id] ? prev : { ...prev, [upcoming.id]: true }
      );
      setPreloadingId(upcoming.id);

      // Gently ensure already-mounted upcoming video is cued at 0:00 and ready to play
      const nextVid = videoRefs.current[upcoming.id];
      if (nextVid && upcoming.id !== slidesRef.current[activeIndexRef.current]?.id) {
        if (nextVid.preload !== 'auto') {
          nextVid.preload = 'auto';
        }
        if (nextVid.readyState === 0) {
          try {
            nextVid.load();
          } catch {
            // Ignore
          }
        } else if (nextVid.currentTime > 0.12 && nextVid.paused) {
          try {
            nextVid.currentTime = 0;
          } catch {
            // Ignore
          }
        }
      }
    }, lowBandwidth ? NEXT_PRELOAD_DELAY_2G_MS : NEXT_PRELOAD_DELAY_MS);

    return () => clearTimer(preloadTimerRef);
  }, [safeIndex, nextIndex, cycleId, canPlay, lowBandwidth]);

  // Authoritative playback controller for the active video ONLY.
  // Deliberately excludes exitingIndex, isTransitioning, and raw slides array to guarantee ZERO mid-slot restarts.
  useEffect(() => {
    const active = slidesRef.current[safeIndex];
    if (!active) return;

    // Pause every non-active, non-exiting video immediately
    slidesRef.current.forEach((s, idx) => {
      if (idx === safeIndex || idx === exitingIndexRef.current) return;
      const vid = videoRefs.current[s.id];
      if (vid && !vid.paused) {
        vid.pause();
      }
    });

    if (active.mediaType !== 'video' || activeHasError) {
      setPlaybackStatus('fallback');
      return;
    }

    const activeVid = videoRefs.current[active.id];
    if (!activeVid) {
      setPlaybackStatus('loading');
      return;
    }

    if (!canPlay) {
      if (!activeVid.paused) {
        activeVid.pause();
      }
      setPlaybackStatus('paused');
      return;
    }

    // Start from 0:00 ONLY once per cycle; resuming from scroll/tab pause NEVER resets currentTime!
    const isFreshCycleStart = startedCycleRef.current !== cycleId;
    if (isFreshCycleStart) {
      startedCycleRef.current = cycleId;
    }

    safePlayVideo(activeVid, active.id, isFreshCycleStart);
  }, [safeIndex, cycleId, canPlay, activeIsMounted, activeHasError, safePlayVideo]);

  // Single authoritative 6-second rotation timer with intelligent next-video readiness handoff
  useEffect(() => {
    clearAdvanceTimers();

    if (count <= 1) return;

    if (!canPlay) {
      // Save remaining interval time so scrolling back resumes smoothly without restarting
      if (slotStartWallMsRef.current !== null) {
        const elapsed = Date.now() - slotStartWallMsRef.current;
        remainingMsRef.current = Math.max(1200, remainingMsRef.current - elapsed);
        slotStartWallMsRef.current = null;
      }
      return;
    }

    const waitMs = Math.max(250, remainingMsRef.current);
    slotStartWallMsRef.current = Date.now();

    advanceTimerRef.current = window.setTimeout(() => {
      advanceTimerRef.current = null;
      slotStartWallMsRef.current = null;

      const list = slidesRef.current;
      if (list.length <= 1 || !canPlayRef.current) return;

      const targetIdx = (activeIndexRef.current + 1) % list.length;
      const targetSlide = list[targetIdx];
      const targetVid = targetSlide ? videoRefs.current[targetSlide.id] : null;

      const targetIsReady =
        !targetSlide ||
        targetSlide.mediaType !== 'video' ||
        Boolean(errorMapRef.current[targetSlide.id]) ||
        Boolean(readyMapRef.current[targetSlide.id]) ||
        Boolean(targetVid && targetVid.readyState >= 2);

      if (targetIsReady) {
        transitionToIndex(targetIdx);
        return;
      }

      // Next video is still buffering on slow network: ensure mounted & wait briefly for canplay
      if (targetSlide?.id) {
        setMountedIds((prev) =>
          prev[targetSlide.id] ? prev : { ...prev, [targetSlide.id]: true }
        );
        setPreloadingId(targetSlide.id);
      }

      pendingTransitionIndexRef.current = targetIdx;
      bufferWaitTimerRef.current = window.setTimeout(() => {
        bufferWaitTimerRef.current = null;
        if (pendingTransitionIndexRef.current === targetIdx && canPlayRef.current) {
          pendingTransitionIndexRef.current = null;
          // Graceful fallback onto crisp WebP poster so slow 2G never freezes the carousel
          transitionToIndex(targetIdx);
        }
      }, MAX_NEXT_BUFFER_WAIT_MS);
    }, waitMs);

    return () => {
      clearAdvanceTimers();
    };
  }, [safeIndex, cycleId, count, canPlay, clearAdvanceTimers, transitionToIndex]);

  const handleVideoMetadata = useCallback(
    (slideId: string, vid: HTMLVideoElement) => {
      applySafePlaybackRate(vid);
      if (
        vid.readyState >= 2 &&
        slidesRef.current[activeIndexRef.current]?.id === slideId &&
        canPlayRef.current &&
        vid.paused &&
        !vid.ended
      ) {
        startedCycleRef.current = cycleIdRef.current;
        safePlayVideo(vid, slideId, false);
      }
    },
    [safePlayVideo]
  );

  const handleVideoReady = useCallback(
    (slideId: string, idx: number, vid: HTMLVideoElement) => {
      applySafePlaybackRate(vid);
      setReadyMap((prev) => (prev[slideId] ? prev : { ...prev, [slideId]: true }));

      // If this video is the currently active slide and was waiting for buffer, play immediately
      if (
        slidesRef.current[activeIndexRef.current]?.id === slideId &&
        canPlayRef.current &&
        vid.paused &&
        !vid.ended
      ) {
        startedCycleRef.current = cycleIdRef.current;
        safePlayVideo(vid, slideId, false);
      }

      // If the 6s timer was waiting for this exact next slide to buffer, transition immediately!
      if (pendingTransitionIndexRef.current === idx && canPlayRef.current) {
        clearTimer(bufferWaitTimerRef);
        pendingTransitionIndexRef.current = null;
        transitionToIndex(idx);
      }
    },
    [safePlayVideo, transitionToIndex]
  );

  const handleVideoError = useCallback(
    (slide: HeroSlide) => {
      const candidates = getSlideVideoCandidates(slide, lowBandwidth);
      const currentAttempt = sourceAttemptRef.current[slide.id] ?? 0;
      if (currentAttempt + 1 < candidates.length) {
        const nextAttempt = currentAttempt + 1;
        sourceAttemptRef.current[slide.id] = nextAttempt;
        setSourceAttemptMap((prev) => ({ ...prev, [slide.id]: nextAttempt }));
        return;
      }

      // All fallback sources exhausted — keep crisp WebP poster cleanly visible
      setErrorMap((errPrev) =>
        errPrev[slide.id] ? errPrev : { ...errPrev, [slide.id]: true }
      );
      if (slidesRef.current[activeIndexRef.current]?.id === slide.id) {
        setPlaybackStatus('fallback');
      }
    },
    [lowBandwidth]
  );

  if (!activeSlide) return null;

  return (
    <section
      ref={sectionRef}
      aria-label="Featured ANJALI JEWELS Luxury Video Showcase"
      data-active-index={safeIndex}
      data-active-slide-id={activeSlide.id}
      data-playback-status={playbackStatus}
      data-transitioning={isTransitioning ? 'true' : 'false'}
      className="relative w-full overflow-hidden bg-hero-cream border-b border-[#C0A885]/55"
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
      {/* 1. HERO VIDEO STAGE — Native 9:16 Luxury Frame with Seamless 700ms Crossfade & Zero Blank Frames */}
      <div className="relative w-full bg-[#EFE4D1] pt-4 sm:pt-6 lg:pt-8 px-4 sm:px-6">
        <div className="relative max-w-6xl mx-auto flex items-center justify-center">
          {/* Desktop Left Navigation Arrow */}
          {count > 1 && (
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous showcase slide"
              className="hidden md:flex absolute left-2 lg:left-6 z-30 w-11 h-11 rounded-full bg-[#EFE4D1]/92 border border-[#C0A885] text-[#2A1B12] hover:bg-[#C0A885]/35 hover:border-[#5E1928] hover:text-[#5E1928] items-center justify-center shadow-[0_4px_14px_rgba(42,27,18,0.12)] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" strokeWidth={1.8} />
            </button>
          )}

          {/* Fixed 9:16 Showcase Frame — Zero layout shift, zero stretching, zero black flashes */}
          <div className="relative w-full max-w-[360px] sm:max-w-[420px] lg:max-w-[460px] aspect-[9/16] overflow-hidden rounded-[18px] border border-[#C0A885]/70 bg-[#E6D8C2] shadow-[0_18px_46px_rgba(52,35,22,0.14)]">
            {slides.map((slide, idx) => {
              const isActive = idx === safeIndex;
              const isExiting = idx === exitingIndex && exitingIndex !== safeIndex;
              const isNext = idx === nextIndex && nextIndex !== safeIndex;
              const isVideoSlide =
                slide.mediaType === 'video' && Boolean(slide.videoUrl);
              const posterSrc = slide.posterWebpUrl || slide.imageUrl;
              const focusY = slide.subjectFocusY ?? 50;
              const hasErrored = Boolean(errorMap[slide.id]);
              const isReady = Boolean(readyMap[slide.id]);
              const isMounted = Boolean(mountedIds[slide.id]) || isActive;
              const isPreloading = preloadingId === slide.id;

              const candidates = getSlideVideoCandidates(slide, lowBandwidth);
              const attemptIdx = sourceAttemptMap[slide.id] ?? 0;
              const resolvedSrc = candidates[attemptIdx] ?? candidates[0] ?? '';

              // Exiting slide stays fully opaque underneath (z-10) while incoming active slide
              // fades smoothly over it (z-20) — eliminating any seam dip or black flicker.
              const layerClass = isActive
                ? 'z-20 opacity-100'
                : isExiting
                  ? 'z-10 opacity-100 pointer-events-none'
                  : 'z-0 opacity-0 pointer-events-none';

              return (
                <div
                  key={slide.id}
                  aria-hidden={!isActive}
                  style={{ transitionDuration: `${CROSSFADE_DURATION_MS}ms` }}
                  className={`absolute inset-0 w-full h-full transition-opacity ease-in-out will-change-[opacity] ${layerClass}`}
                >
                  {/* Always-present crisp WebP poster prevents black frames & layout shift */}
                  <img
                    src={posterSrc}
                    alt={slide.title}
                    loading={idx === 0 || isActive || isNext ? 'eager' : 'lazy'}
                    fetchPriority={idx === 0 ? 'high' : 'auto'}
                    decoding="async"
                    style={{ objectPosition: `50% ${focusY}%` }}
                    className="absolute inset-0 w-full h-full object-cover"
                  />

                  {isVideoSlide && isMounted && !hasErrored && resolvedSrc && (
                    <video
                      ref={(el) => {
                        videoRefs.current[slide.id] = el;
                      }}
                      src={resolvedSrc}
                      poster={posterSrc}
                      muted
                      playsInline
                      disablePictureInPicture
                      preload={isActive || isPreloading ? 'auto' : 'metadata'}
                      onLoadedMetadata={(e) =>
                        handleVideoMetadata(slide.id, e.currentTarget)
                      }
                      onLoadedData={(e) =>
                        handleVideoReady(slide.id, idx, e.currentTarget)
                      }
                      onCanPlay={(e) =>
                        handleVideoReady(slide.id, idx, e.currentTarget)
                      }
                      onPlaying={() => {
                        setReadyMap((prev) =>
                          prev[slide.id] ? prev : { ...prev, [slide.id]: true }
                        );
                        if (slidesRef.current[activeIndexRef.current]?.id === slide.id) {
                          setPlaybackStatus('playing');
                        }
                      }}
                      onWaiting={() => {
                        if (slidesRef.current[activeIndexRef.current]?.id === slide.id) {
                          setPlaybackStatus('loading');
                        }
                      }}
                      onEnded={() => {
                        // Never restart mid-interval; if somehow the timer isn't running, advance cleanly
                        if (
                          slidesRef.current[activeIndexRef.current]?.id === slide.id &&
                          advanceTimerRef.current === null &&
                          bufferWaitTimerRef.current === null &&
                          canPlayRef.current
                        ) {
                          transitionToIndex(idx + 1);
                        }
                      }}
                      onError={() => handleVideoError(slide)}
                      style={{ objectPosition: `50% ${focusY}%` }}
                      className={`relative z-10 w-full h-full object-cover transition-opacity duration-300 ${
                        isReady ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Right Navigation Arrow */}
          {count > 1 && (
            <button
              type="button"
              onClick={goNext}
              aria-label="Next showcase slide"
              className="hidden md:flex absolute right-2 lg:right-6 z-30 w-11 h-11 rounded-full bg-[#EFE4D1]/92 border border-[#C0A885] text-[#2A1B12] hover:bg-[#C0A885]/35 hover:border-[#5E1928] hover:text-[#5E1928] items-center justify-center shadow-[0_4px_14px_rgba(42,27,18,0.12)] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" strokeWidth={1.8} />
            </button>
          )}
        </div>
      </div>

      {/* 2. COMPACT PREMIUM CREAM (#EFE4D1) HERO CONTENT SECTION WITH SUBTLE SATIN FINISH (PRESERVED) */}
      <div className="w-full bg-hero-cream-gloss px-4 sm:px-8 pt-3.5 sm:pt-4 pb-4 sm:pb-5">
        <div
          key={activeSlide.id}
          className="max-w-2xl mx-auto text-center space-y-1.5 sm:space-y-2 animate-hero-text-fade"
        >
          <p className="text-[10px] sm:text-[11px] font-medium tracking-[0.26em] uppercase text-[#7A5938]">
            {activeSlide.eyebrow}
          </p>

          <h2 className="font-serif text-[25px] sm:text-[32px] lg:text-[38px] font-medium text-[#1E120B] leading-[1.14] tracking-[0.015em] [text-wrap:balance]">
            {activeSlide.title}
          </h2>

          <p className="text-[12.5px] sm:text-[13.5px] font-normal text-[#4D3829]/90 leading-[1.45] max-w-xl mx-auto">
            {activeSlide.subtitle}
          </p>

          <div className="pt-1">
            <button
              type="button"
              onClick={() => onNavigateDestination(activeSlide.destination)}
              className="btn-maroon px-6 sm:px-7 py-2 sm:py-2.5 rounded-md text-[11px] sm:text-xs font-semibold tracking-[0.2em] uppercase whitespace-nowrap cursor-pointer"
            >
              {activeSlide.ctaLabel}
            </button>
          </div>
        </div>

        {count > 1 && (
          <div className="max-w-2xl mx-auto pt-3 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous hero slide"
              className="md:hidden w-7 h-7 rounded-full border border-[#C0A885] bg-[#F7EFE1]/90 text-[#2A1B12] hover:border-[#5E1928] hover:text-[#5E1928] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            <div
              className="flex items-center justify-center gap-2"
              role="tablist"
              aria-label="Hero showcase slides"
            >
              {slides.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === safeIndex}
                  aria-label={`View slide ${idx + 1}: ${slide.title}`}
                  onClick={() => goTo(idx)}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    idx === safeIndex
                      ? 'w-8 bg-[#5E1928]'
                      : 'w-2 bg-[#C0A885] hover:bg-[#8E704D]'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={goNext}
              aria-label="Next hero slide"
              className="md:hidden w-7 h-7 rounded-full border border-[#C0A885] bg-[#F7EFE1]/90 text-[#2A1B12] hover:border-[#5E1928] hover:text-[#5E1928] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
};

export const HeroSlider = React.memo(HeroSliderInner);
