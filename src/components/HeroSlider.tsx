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
const CROSSFADE_DURATION_MS = 600;
const BLOB_FETCH_DELAY_MS = 1100;
const MOUNT_NEXT_DECODER_AFTER_MS = 3800;
const MAX_NEXT_BUFFER_WAIT_MS = 2400;
const MAX_INITIAL_LOAD_GUARD_MS = 5000;
const MIN_SEAMLESS_DURATION_SEC = (SLIDE_INTERVAL_MS + CROSSFADE_DURATION_MS + 150) / 1000;

/**
 * Module-scoped in-memory Blob URL cache so every hero video is downloaded ONCE
 * sequentially and subsequently plays 100% from local RAM — zero network re-fetching,
 * zero Range-request stalling, and instant 0:00 cueing on every loop.
 * Populating this cache NEVER calls React setState so active playback experiences zero re-renders.
 */
const blobUrlCache = new Map<string, string>();
const inFlightPrefetches = new Map<string, Promise<string | null>>();

function prefetchVideoToBlob(url: string): Promise<string | null> {
  if (!url || typeof window === 'undefined' || typeof fetch === 'undefined') {
    return Promise.resolve(null);
  }
  const cached = blobUrlCache.get(url);
  if (cached) return Promise.resolve(cached);

  const existing = inFlightPrefetches.get(url);
  if (existing) return existing;

  const task = fetch(url, { credentials: 'same-origin' })
    .then((res) => {
      if (!res.ok) return null;
      return res.blob();
    })
    .then((blob) => {
      if (!blob || blob.size === 0) return null;
      const objUrl = URL.createObjectURL(blob);
      blobUrlCache.set(url, objUrl);
      return objUrl;
    })
    .catch(() => null)
    .finally(() => {
      inFlightPrefetches.delete(url);
    });

  inFlightPrefetches.set(url, task);
  return task;
}

/**
 * Selects the lightweight 720×1280 Mobile HD tier (~1.05 MB, Main@3.1, zero B-frames)
 * on phones or moderate/slower connections, and the 1080×1920 Full HD tier (~1.99 MB,
 * High@4.0, zero B-frames) on desktop/tablet/fast networks.
 */
function shouldUseMobileStream(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;

  const conn = (
    navigator as Navigator & {
      connection?: {
        saveData?: boolean;
        effectiveType?: string;
        downlink?: number;
      };
    }
  ).connection;

  if (conn) {
    const slowDownlink =
      typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 4.5;
    if (
      conn.saveData ||
      conn.effectiveType === 'slow-2g' ||
      conn.effectiveType === '2g' ||
      conn.effectiveType === '3g' ||
      slowDownlink
    ) {
      return true;
    }
  }

  if (window.innerWidth <= 640) return true;

  const isSmallViewport = window.innerWidth <= 768;
  const isCoarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  return isSmallViewport && isCoarsePointer;
}

function getSlideVideoCandidates(
  slide: HeroSlide,
  preferMobile: boolean
): string[] {
  const raw = preferMobile
    ? [slide.lowBandwidthVideoUrl, slide.videoUrl, slide.sourceVideoUrl]
    : [slide.videoUrl, slide.lowBandwidthVideoUrl, slide.sourceVideoUrl];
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
    vid.playbackRate = Math.max(0.72, dur / (MIN_SEAMLESS_DURATION_SEC + 0.1));
  } else if (vid.playbackRate !== 1) {
    vid.playbackRate = 1;
  }
}

/**
 * Waits until a newly started video has decoded & presented its first real active motion frame
 * (or at most 80ms), guaranteeing the incoming layer enters the crossfade already moving smoothly.
 */
function waitForFirstMotionFrame(
  vid: HTMLVideoElement,
  callback: () => void
): () => void {
  let done = false;
  let rafId: number | null = null;
  let rvfId: number | null = null;
  const finish = () => {
    if (done) return;
    done = true;
    window.clearTimeout(capTimer);
    callback();
  };

  const capTimer = window.setTimeout(finish, 80);

  const rvfcVid = vid as HTMLVideoElement & {
    requestVideoFrameCallback?: (cb: () => void) => number;
    cancelVideoFrameCallback?: (id: number) => void;
  };

  if (typeof rvfcVid.requestVideoFrameCallback === 'function') {
    rvfId = rvfcVid.requestVideoFrameCallback(() => finish());
  } else {
    rafId = window.requestAnimationFrame(() => {
      rafId = window.requestAnimationFrame(() => finish());
    });
  }

  return () => {
    done = true;
    window.clearTimeout(capTimer);
    if (rafId !== null) window.cancelAnimationFrame(rafId);
    if (rvfId !== null && typeof rvfcVid.cancelVideoFrameCallback === 'function') {
      rvfcVid.cancelVideoFrameCallback(rvfId);
    }
  };
}

const HeroSliderInner: React.FC<HeroSliderProps> = ({
  slides: propSlides,
  onNavigateDestination: propNavigate,
}) => {
  const { config, navigateByDestination } = useStore();
  const rawSlides = propSlides ?? config.heroSlides;
  const onNavigateDestination = propNavigate ?? navigateByDestination;

  // Stabilize slide identity so unrelated cloud config refreshes never interrupt playback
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
  const [preferMobile] = useState<boolean>(() => shouldUseMobileStream());

  // Strictly at most 2 <video> elements ever exist in DOM (active + either exiting or preloading next)
  const [preloadNextId, setPreloadNextId] = useState<string | null>(null);
  const [readyMap, setReadyMap] = useState<Record<string, boolean>>({});
  const [errorMap, setErrorMap] = useState<Record<string, boolean>>({});
  const [sourceAttemptMap, setSourceAttemptMap] = useState<Record<string, number>>({});

  const sectionRef = useRef<HTMLElement | null>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const mountedSrcRef = useRef<Record<string, string>>({});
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

  const errorMapRef = useRef(errorMap);
  errorMapRef.current = errorMap;

  const startedCycleRef = useRef<number>(-1);
  const cycleIdRef = useRef<number>(0);
  const sourceAttemptRef = useRef<Record<string, number>>({});
  const pendingTransitionIndexRef = useRef<number | null>(null);

  // Authoritative timer & cancellation refs
  const advanceTimerRef = useRef<number | null>(null);
  const loadGuardTimerRef = useRef<number | null>(null);
  const bufferWaitTimerRef = useRef<number | null>(null);
  const crossfadeCleanupRef = useRef<number | null>(null);
  const blobFetchTimerRef = useRef<number | null>(null);
  const mountNextTimerRef = useRef<number | null>(null);
  const cancelMotionFrameWaitRef = useRef<(() => void) | null>(null);

  // Exact 6.000-second active playback interval accounting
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
    clearTimer(loadGuardTimerRef);
    clearTimer(bufferWaitTimerRef);
    pendingTransitionIndexRef.current = null;
  }, []);

  /**
   * Resolves the video URL for a mounted slide and locks it in mountedSrcRef while mounted,
   * so an actively playing <video> NEVER reloads or swaps its src attribute mid-playback.
   */
  const getLockedSlideSrc = useCallback(
    (slide: HeroSlide, shouldMount: boolean): string => {
      const attemptIdx = sourceAttemptMap[slide.id] ?? 0;
      const attemptKey = `${slide.id}::${attemptIdx}`;
      if (!shouldMount) {
        delete mountedSrcRef.current[attemptKey];
        delete mountedSrcRef.current[slide.id];
        return '';
      }
      const existingLocked = mountedSrcRef.current[attemptKey];
      if (existingLocked) return existingLocked;

      const candidates = getSlideVideoCandidates(slide, preferMobile);
      const networkUrl = candidates[attemptIdx] ?? candidates[0] ?? '';
      if (!networkUrl) return '';

      // Prefer in-memory Blob URL whenever already fetched (100% RAM playback, zero network stall)
      const chosen = blobUrlCache.get(networkUrl) ?? networkUrl;
      mountedSrcRef.current[attemptKey] = chosen;
      mountedSrcRef.current[slide.id] = chosen;
      return chosen;
    },
    [preferMobile, sourceAttemptMap]
  );

  const safePlayVideo = useCallback(
    (vid: HTMLVideoElement, slideId: string, resetToStart: boolean): Promise<boolean> => {
      vid.muted = true;
      vid.defaultMuted = true;
      applySafePlaybackRate(vid);

      if (resetToStart) {
        try {
          if (vid.readyState >= 1 && vid.currentTime > 0.08) {
            vid.currentTime = 0;
          }
        } catch {
          // Ignore seek before metadata
        }
      }

      if (!vid.paused && !vid.ended) {
        if (slidesRef.current[activeIndexRef.current]?.id === slideId) {
          setPlaybackStatus('playing');
        }
        return Promise.resolve(true);
      }

      try {
        const playPromise = vid.play();
        if (playPromise && typeof playPromise.then === 'function') {
          return playPromise
            .then(() => {
              if (slidesRef.current[activeIndexRef.current]?.id === slideId) {
                setPlaybackStatus('playing');
              }
              return true;
            })
            .catch(() => {
              if (slidesRef.current[activeIndexRef.current]?.id === slideId) {
                setPlaybackStatus(vid.readyState >= 2 ? 'fallback' : 'loading');
              }
              return false;
            });
        }
        return Promise.resolve(true);
      } catch {
        if (slidesRef.current[activeIndexRef.current]?.id === slideId) {
          setPlaybackStatus('fallback');
        }
        return Promise.resolve(false);
      }
    },
    []
  );

  // Single authoritative transition handler using outgoing-on-top crossfade (ZERO opacity:0 decoder throttling!)
  const transitionToIndex = useCallback(
    (targetIdx: number) => {
      const list = slidesRef.current;
      const total = list.length;
      if (total <= 1) return;

      const currentIdx = activeIndexRef.current % total;
      const normalized = ((targetIdx % total) + total) % total;
      if (normalized === currentIdx) return;

      clearAdvanceTimers();
      clearTimer(blobFetchTimerRef);
      clearTimer(mountNextTimerRef);
      clearTimer(crossfadeCleanupRef);
      if (cancelMotionFrameWaitRef.current) {
        cancelMotionFrameWaitRef.current();
        cancelMotionFrameWaitRef.current = null;
      }

      const incomingSlide = list[normalized];
      const outgoingSlide = list[currentIdx];

      const commitVisualCrossfade = () => {
        // Reset exact 6.000s clock for the incoming slide
        remainingMsRef.current = SLIDE_INTERVAL_MS;
        slotStartWallMsRef.current = null;

        const nextCycle = cycleIdRef.current + 1;
        cycleIdRef.current = nextCycle;

        activeIndexRef.current = normalized;
        exitingIndexRef.current = currentIdx;

        setExitingIndex(currentIdx);
        setActiveIndex(normalized);
        setIsTransitioning(true);
        setPreloadNextId(null);
        setCycleId(nextCycle);

        const incomingVid = incomingSlide ? videoRefs.current[incomingSlide.id] : null;
        if (
          incomingSlide &&
          incomingSlide.mediaType === 'video' &&
          !errorMapRef.current[incomingSlide.id] &&
          canPlayRef.current
        ) {
          if (incomingVid) {
            startedCycleRef.current = nextCycle;
            if (!incomingVid.paused && !incomingVid.ended) {
              setPlaybackStatus('playing');
            } else {
              void safePlayVideo(incomingVid, incomingSlide.id, true);
            }
          } else {
            setPlaybackStatus('loading');
          }
        } else {
          setPlaybackStatus('fallback');
        }

        // Release outgoing video hardware decoder cleanly once the 600ms crossfade is 100% finished
        crossfadeCleanupRef.current = window.setTimeout(() => {
          crossfadeCleanupRef.current = null;
          if (outgoingSlide) {
            const outgoingVid = videoRefs.current[outgoingSlide.id];
            const latestActiveId = slidesRef.current[activeIndexRef.current]?.id;
            if (outgoingSlide.id !== latestActiveId) {
              if (outgoingVid) {
                outgoingVid.pause();
              }
              delete mountedSrcRef.current[outgoingSlide.id];
              delete mountedSrcRef.current[
                `${outgoingSlide.id}::${sourceAttemptRef.current[outgoingSlide.id] ?? 0}`
              ];
              setReadyMap((prev) =>
                prev[outgoingSlide.id] ? { ...prev, [outgoingSlide.id]: false } : prev
              );
            }
          }
          exitingIndexRef.current = null;
          setExitingIndex(null);
          setIsTransitioning(false);
        }, CROSSFADE_DURATION_MS + 40);
      };

      // Pre-roll incoming video AT opacity:1 (behind opaque z-20 outgoing slide!) so GPU hardware
      // decoding runs unthrottled and frame 1 of the crossfade is already smoothly in motion.
      const incomingVid = incomingSlide ? videoRefs.current[incomingSlide.id] : null;
      if (
        incomingSlide &&
        incomingVid &&
        incomingSlide.mediaType === 'video' &&
        !errorMapRef.current[incomingSlide.id] &&
        canPlayRef.current &&
        incomingVid.readyState >= 2
      ) {
        void safePlayVideo(incomingVid, incomingSlide.id, true).then((started) => {
          if (started) {
            cancelMotionFrameWaitRef.current = waitForFirstMotionFrame(
              incomingVid,
              () => {
                cancelMotionFrameWaitRef.current = null;
                commitVisualCrossfade();
              }
            );
          } else {
            commitVisualCrossfade();
          }
        });
      } else {
        commitVisualCrossfade();
      }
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

  // Clean up all timers on unmount
  useEffect(() => {
    return () => {
      clearAdvanceTimers();
      clearTimer(crossfadeCleanupRef);
      clearTimer(blobFetchTimerRef);
      clearTimer(mountNextTimerRef);
      if (cancelMotionFrameWaitRef.current) {
        cancelMotionFrameWaitRef.current();
        cancelMotionFrameWaitRef.current = null;
      }
    };
  }, [clearAdvanceTimers]);

  // Pause hero playback when browser tab is hidden
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibility = () => setIsPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', handleVisibility);
    return () =>
      document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  // Pause cleanly when scrolled out of viewport (resume seamlessly on scroll back without restarting)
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
  const activeHasError = Boolean(activeSlideId && errorMap[activeSlideId]);

  // Zero-contention background RAM caching & late-stage single-next-slide decoder mounting:
  // 1) Wait 1.1s so current slide gets 100% network/CPU/GPU priority on startup.
  // 2) Fetch next video into RAM Blob cache silently (ZERO React re-render!).
  // 3) Mount the single next <video> element at t=3.8s (only 2.2s before transition, already in RAM).
  useEffect(() => {
    clearTimer(blobFetchTimerRef);
    clearTimer(mountNextTimerRef);
    if (count <= 1 || !canPlay || isTransitioning) return;

    const list = slidesRef.current;
    const active = list[safeIndex];
    const upcoming = list[nextIndex];
    if (!upcoming || upcoming.id === active?.id || upcoming.mediaType !== 'video') {
      return;
    }

    let cancelled = false;
    const primaryNextUrl = getSlideVideoCandidates(upcoming, preferMobile)[0] ?? '';

    // Step 1: Quietly fetch next slide (and then slide after next) into RAM Blob cache with ZERO setState
    blobFetchTimerRef.current = window.setTimeout(() => {
      blobFetchTimerRef.current = null;
      if (cancelled) return;

      const warmAfterNext = () => {
        if (cancelled) return;
        const afterNext = list[(nextIndex + 1) % list.length];
        const afterUrl =
          afterNext && afterNext.id !== active?.id && afterNext.id !== upcoming.id
            ? getSlideVideoCandidates(afterNext, preferMobile)[0]
            : '';
        if (afterUrl && !blobUrlCache.has(afterUrl)) {
          void prefetchVideoToBlob(afterUrl);
        }
      };

      if (primaryNextUrl && !blobUrlCache.has(primaryNextUrl)) {
        void prefetchVideoToBlob(primaryNextUrl).then(() => {
          warmAfterNext();
        });
      } else {
        warmAfterNext();
      }
    }, BLOB_FETCH_DELAY_MS);

    // Step 2: Mount the single next <video> decoder at t=3.8s behind the opaque active slide
    mountNextTimerRef.current = window.setTimeout(() => {
      mountNextTimerRef.current = null;
      if (!cancelled) {
        setPreloadNextId(upcoming.id);
      }
    }, MOUNT_NEXT_DECODER_AFTER_MS);

    return () => {
      cancelled = true;
      clearTimer(blobFetchTimerRef);
      clearTimer(mountNextTimerRef);
    };
  }, [safeIndex, nextIndex, cycleId, count, canPlay, isTransitioning, preferMobile]);

  // Authoritative active video playback controller (never restarts mid-slot!)
  useEffect(() => {
    const active = slidesRef.current[safeIndex];
    if (!active) return;

    // Ensure every non-active, non-exiting video stays paused so only the required video plays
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

    const isFreshCycleStart = startedCycleRef.current !== cycleId;
    if (isFreshCycleStart) {
      startedCycleRef.current = cycleId;
    }

    void safePlayVideo(activeVid, active.id, isFreshCycleStart);
  }, [safeIndex, cycleId, canPlay, activeHasError, safePlayVideo]);

  // Exact 6.000-second rotation timer synchronized to real playback status
  useEffect(() => {
    clearAdvanceTimers();
    if (count <= 1) return;

    if (!canPlay) {
      if (slotStartWallMsRef.current !== null) {
        const elapsed = Date.now() - slotStartWallMsRef.current;
        remainingMsRef.current = Math.max(1000, remainingMsRef.current - elapsed);
        slotStartWallMsRef.current = null;
      }
      return;
    }

    if (playbackStatus === 'loading') {
      if (slotStartWallMsRef.current !== null) {
        const elapsed = Date.now() - slotStartWallMsRef.current;
        remainingMsRef.current = Math.max(1000, remainingMsRef.current - elapsed);
        slotStartWallMsRef.current = null;
      }
      loadGuardTimerRef.current = window.setTimeout(() => {
        loadGuardTimerRef.current = null;
        if (canPlayRef.current) {
          setPlaybackStatus((curr) => (curr === 'loading' ? 'fallback' : curr));
        }
      }, MAX_INITIAL_LOAD_GUARD_MS);
      return () => clearAdvanceTimers();
    }

    if (playbackStatus !== 'playing' && playbackStatus !== 'fallback') {
      return;
    }

    const waitMs = Math.max(200, remainingMsRef.current);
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
        Boolean(targetVid && targetVid.readyState >= 3);

      if (targetIsReady) {
        transitionToIndex(targetIdx);
        return;
      }

      // Next slide still buffering on very slow network: ensure mounted and wait briefly for canplay
      if (targetSlide?.id) {
        setPreloadNextId(targetSlide.id);
      }

      pendingTransitionIndexRef.current = targetIdx;
      bufferWaitTimerRef.current = window.setTimeout(() => {
        bufferWaitTimerRef.current = null;
        if (pendingTransitionIndexRef.current === targetIdx && canPlayRef.current) {
          pendingTransitionIndexRef.current = null;
          transitionToIndex(targetIdx);
        }
      }, MAX_NEXT_BUFFER_WAIT_MS);
    }, waitMs);

    return () => {
      clearAdvanceTimers();
    };
  }, [safeIndex, cycleId, count, canPlay, playbackStatus, clearAdvanceTimers, transitionToIndex]);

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
        void safePlayVideo(vid, slideId, false);
      }
    },
    [safePlayVideo]
  );

  const handleVideoReady = useCallback(
    (slideId: string, idx: number, vid: HTMLVideoElement) => {
      applySafePlaybackRate(vid);
      setReadyMap((prev) => (prev[slideId] ? prev : { ...prev, [slideId]: true }));

      if (
        slidesRef.current[activeIndexRef.current]?.id === slideId &&
        canPlayRef.current &&
        vid.paused &&
        !vid.ended
      ) {
        startedCycleRef.current = cycleIdRef.current;
        void safePlayVideo(vid, slideId, false);
      }

      if (
        pendingTransitionIndexRef.current === idx &&
        canPlayRef.current &&
        vid.readyState >= 3
      ) {
        clearTimer(bufferWaitTimerRef);
        pendingTransitionIndexRef.current = null;
        transitionToIndex(idx);
      }
    },
    [safePlayVideo, transitionToIndex]
  );

  const handleVideoError = useCallback(
    (slide: HeroSlide) => {
      const candidates = getSlideVideoCandidates(slide, preferMobile);
      const currentAttempt = sourceAttemptRef.current[slide.id] ?? 0;
      if (currentAttempt + 1 < candidates.length) {
        const nextAttempt = currentAttempt + 1;
        sourceAttemptRef.current[slide.id] = nextAttempt;
        delete mountedSrcRef.current[slide.id];
        setSourceAttemptMap((prev) => ({ ...prev, [slide.id]: nextAttempt }));
        return;
      }

      setErrorMap((errPrev) =>
        errPrev[slide.id] ? errPrev : { ...errPrev, [slide.id]: true }
      );
      if (slidesRef.current[activeIndexRef.current]?.id === slide.id) {
        setPlaybackStatus('fallback');
      }
    },
    [preferMobile]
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
      {/* 1. HERO VIDEO STAGE — Native 9:16 Luxury Frame with Zero-Throttle Outgoing-on-Top Crossfade */}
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

          {/* Fixed 9:16 Showcase Frame — Isolated GPU compositor layer, zero layout shift, zero black flashes */}
          <div
            style={{ contain: 'layout paint', isolation: 'isolate' }}
            className="relative w-full max-w-[360px] sm:max-w-[420px] lg:max-w-[460px] aspect-[9/16] overflow-hidden rounded-[18px] border border-[#C0A885]/70 bg-[#E6D8C2] shadow-[0_18px_46px_rgba(52,35,22,0.14)]"
          >
            {slides.map((slide, idx) => {
              const isActive = idx === safeIndex;
              const isExiting = idx === exitingIndex && exitingIndex !== safeIndex;
              const isNext = idx === nextIndex && nextIndex !== safeIndex;
              const isPreloadingNext = !isTransitioning && preloadNextId === slide.id;
              const isVideoSlide =
                slide.mediaType === 'video' && Boolean(slide.videoUrl);
              const posterSrc = slide.posterWebpUrl || slide.imageUrl;
              const focusY = slide.subjectFocusY ?? 50;
              const hasErrored = Boolean(errorMap[slide.id]);
              const isReady = Boolean(readyMap[slide.id]);

              // Strictly render at most 2 <video> elements in DOM to prevent hardware decoder contention
              const shouldMountVideo =
                isVideoSlide &&
                !hasErrored &&
                (isActive || isExiting || isPreloadingNext);

              const resolvedSrc = getLockedSlideSrc(slide, shouldMountVideo);

              /**
               * Outgoing-on-Top Zero-Throttle Crossfade Layering:
               * - Steady state: Active slide is z-20 opacity-100; preloading next slide sits behind it at
               *   z-10 opacity-100 (NEVER opacity-0 so Chrome/Safari NEVER suspend its GPU video surface!).
               * - During 600ms crossfade: Outgoing slide stays z-20 and smoothly fades opacity 1 -> 0,
               *   revealing the already-playing, 100% opaque incoming slide at z-10 underneath!
               * - After 600ms: Incoming slide promotes to z-20 opacity-100 (zero visual change) and outgoing unmounts.
               */
              const layerClass = isExiting
                ? 'z-20 opacity-0 transition-opacity will-change-[opacity] pointer-events-none'
                : isActive
                  ? isTransitioning
                    ? 'z-10 opacity-100'
                    : 'z-20 opacity-100'
                  : isPreloadingNext
                    ? 'z-10 opacity-100 pointer-events-none'
                    : 'z-0 opacity-0 pointer-events-none';

              return (
                <div
                  key={slide.id}
                  aria-hidden={!isActive}
                  style={
                    isExiting
                      ? {
                          transitionDuration: `${CROSSFADE_DURATION_MS}ms`,
                          transitionTimingFunction: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
                        }
                      : undefined
                  }
                  className={`absolute inset-0 w-full h-full ${layerClass}`}
                >
                  {/* Always-present crisp Full HD WebP poster prevents black frames & layout shift */}
                  <img
                    src={posterSrc}
                    alt={slide.title}
                    width={1080}
                    height={1920}
                    loading={idx === 0 || isActive || isNext ? 'eager' : 'lazy'}
                    fetchPriority={idx === 0 ? 'high' : 'auto'}
                    decoding="async"
                    style={{ objectPosition: `50% ${focusY}%` }}
                    className="absolute inset-0 w-full h-full object-cover"
                  />

                  {shouldMountVideo && resolvedSrc && (
                    <video
                      ref={(el) => {
                        videoRefs.current[slide.id] = el;
                      }}
                      src={resolvedSrc}
                      poster={posterSrc}
                      width={preferMobile ? 720 : 1080}
                      height={preferMobile ? 1280 : 1920}
                      muted
                      playsInline
                      disablePictureInPicture
                      disableRemotePlayback
                      preload="auto"
                      onLoadedMetadata={(e) =>
                        handleVideoMetadata(slide.id, e.currentTarget)
                      }
                      onLoadedData={(e) =>
                        handleVideoReady(slide.id, idx, e.currentTarget)
                      }
                      onCanPlay={(e) =>
                        handleVideoReady(slide.id, idx, e.currentTarget)
                      }
                      onCanPlayThrough={(e) =>
                        handleVideoReady(slide.id, idx, e.currentTarget)
                      }
                      onPlaying={() => {
                        setReadyMap((prev) =>
                          prev[slide.id] ? prev : { ...prev, [slide.id]: true }
                        );
                        if (slidesRef.current[activeIndexRef.current]?.id === slide.id) {
                          setPlaybackStatus((curr) =>
                            curr === 'playing' ? curr : 'playing'
                          );
                        }
                      }}
                      onStalled={(e) => {
                        const vid = e.currentTarget;
                        if (
                          slidesRef.current[activeIndexRef.current]?.id === slide.id &&
                          canPlayRef.current &&
                          vid.paused &&
                          !vid.ended
                        ) {
                          void safePlayVideo(vid, slide.id, false);
                        }
                      }}
                      onEnded={() => {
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
                      className={`relative z-10 w-full h-full object-cover ${
                        isReady ? 'opacity-100' : 'opacity-[0.01]'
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
