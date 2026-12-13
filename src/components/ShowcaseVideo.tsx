import React, { useEffect, useRef, useState } from 'react';

interface ShowcaseVideoProps {
  src: string;
  lowBandwidthSrc?: string;
  fallbackSrc?: string;
  webmSrc?: string;
  poster?: string;
  ariaLabel: string;
  focusY?: number;
  maxWidthClass?: string;
  aspectClass?: string;
}

function isSlowConnection(): boolean {
  if (typeof navigator === 'undefined') return false;
  const conn = (
    navigator as Navigator & {
      connection?: {
        saveData?: boolean;
        effectiveType?: string;
        downlink?: number;
      };
    }
  ).connection;
  if (!conn) return false;
  const slowDownlink =
    typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 3.5;
  return Boolean(
    conn.saveData ||
      conn.effectiveType === 'slow-2g' ||
      conn.effectiveType === '2g' ||
      conn.effectiveType === '3g' ||
      slowDownlink
  );
}

export const ShowcaseVideo: React.FC<ShowcaseVideoProps> = ({
  src,
  lowBandwidthSrc,
  fallbackSrc,
  webmSrc,
  poster,
  ariaLabel,
  focusY = 50,
  maxWidthClass = 'max-w-[340px] sm:max-w-[380px]',
  aspectClass = 'aspect-[9/16]',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [shouldLoad, setShouldLoad] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [slowNet] = useState<boolean>(() => isSlowConnection());

  const primarySrc = slowNet && lowBandwidthSrc ? lowBandwidthSrc : src;

  // Mount video when approaching viewport and release hardware decoder when scrolled far off-screen
  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof IntersectionObserver === 'undefined') {
      setShouldLoad(true);
      return;
    }

    const loadObserver = new IntersectionObserver(
      (entries) => {
        const nearViewport = Boolean(entries[0]?.isIntersecting);
        setShouldLoad(nearViewport);
        if (!nearViewport) {
          setVideoReady(false);
        }
      },
      { rootMargin: slowNet ? '160px 0px' : '420px 0px' }
    );
    loadObserver.observe(container);
    return () => loadObserver.disconnect();
  }, [slowNet]);

  // Play only while visible in viewport AND browser tab is active; pause cleanly off-screen
  useEffect(() => {
    if (!shouldLoad) {
      setIsVisible(false);
      return;
    }
    const container = containerRef.current;
    if (!container || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const playObserver = new IntersectionObserver(
      (entries) => {
        setIsVisible(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.2 }
    );

    playObserver.observe(container);
    return () => playObserver.disconnect();
  }, [shouldLoad]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || hasError) return;

    const syncPlayback = () => {
      if (isVisible && !document.hidden) {
        video.muted = true;
        video.defaultMuted = true;
        if (video.paused) {
          void video.play().catch(() => {
            // Graceful fallback: crisp poster image remains visible
          });
        }
      } else if (!video.paused) {
        video.pause();
      }
    };

    syncPlayback();
    document.addEventListener('visibilitychange', syncPlayback);
    return () => {
      document.removeEventListener('visibilitychange', syncPlayback);
      if (!video.paused) {
        video.pause();
      }
    };
  }, [isVisible, shouldLoad, hasError, primarySrc]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${maxWidthClass} mx-auto rounded-2xl overflow-hidden border border-[#B08B4F]/55 bg-[#E6D8C2] shadow-[0_14px_34px_rgba(30,18,11,0.16)]`}
    >
      <div className={`relative w-full ${aspectClass} overflow-hidden`}>
        {/* Always-present crisp Full HD WebP poster prevents blank spaces, flashing, and layout shift */}
        {poster && (
          <img
            src={poster}
            alt={ariaLabel}
            width={1080}
            height={1920}
            loading="lazy"
            decoding="async"
            style={{ objectPosition: `50% ${focusY}%` }}
            className="absolute inset-0 w-full h-full object-cover block"
          />
        )}

        {shouldLoad && !hasError && (
          <video
            ref={videoRef}
            poster={poster}
            aria-label={ariaLabel}
            width={1080}
            height={1920}
            muted
            loop
            playsInline
            disablePictureInPicture
            disableRemotePlayback
            preload={slowNet ? 'metadata' : 'auto'}
            onLoadedData={() => setVideoReady(true)}
            onCanPlay={() => setVideoReady(true)}
            onCanPlayThrough={() => setVideoReady(true)}
            onPlaying={() => setVideoReady(true)}
            onStalled={(e) => {
              const v = e.currentTarget;
              if (isVisible && !document.hidden && v.paused) {
                void v.play().catch(() => {});
              }
            }}
            onError={() => setHasError(true)}
            style={{ objectPosition: `50% ${focusY}%` }}
            className={`relative z-10 w-full h-full object-cover block transition-opacity duration-500 ${
              videoReady ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {webmSrc && <source src={webmSrc} type="video/webm" />}
            <source src={primarySrc} type="video/mp4" />
            {src !== primarySrc && <source src={src} type="video/mp4" />}
            {fallbackSrc && fallbackSrc !== src && (
              <source src={fallbackSrc} type="video/mp4" />
            )}
          </video>
        )}
      </div>
    </div>
  );
};
