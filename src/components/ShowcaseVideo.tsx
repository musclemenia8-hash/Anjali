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

  // Lazy-mount video source only when user scrolls close to this section
  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof IntersectionObserver === 'undefined') {
      setShouldLoad(true);
      return;
    }

    const loadObserver = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShouldLoad(true);
          loadObserver.disconnect();
        }
      },
      { rootMargin: slowNet ? '60px 0px' : '200px 0px' }
    );
    loadObserver.observe(container);
    return () => loadObserver.disconnect();
  }, [slowNet]);

  // Play only while visible in viewport AND browser tab is active; pause immediately off-screen
  useEffect(() => {
    if (!shouldLoad) return;
    const container = containerRef.current;
    if (!container || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const playObserver = new IntersectionObserver(
      (entries) => {
        setIsVisible(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.25 }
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
        void video.play().catch(() => {
          // Graceful fallback: crisp poster image remains visible
        });
      } else {
        video.pause();
      }
    };

    syncPlayback();
    document.addEventListener('visibilitychange', syncPlayback);
    return () => {
      document.removeEventListener('visibilitychange', syncPlayback);
      video.pause();
    };
  }, [isVisible, shouldLoad, hasError, primarySrc]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${maxWidthClass} mx-auto rounded-2xl overflow-hidden border border-[#B08B4F]/55 bg-[#E6D8C2] shadow-[0_14px_34px_rgba(30,18,11,0.16)]`}
    >
      <div className={`relative w-full ${aspectClass} overflow-hidden`}>
        {/* Always-present crisp WebP poster prevents blank spaces, flashing, and layout shift */}
        {poster && (
          <img
            src={poster}
            alt={ariaLabel}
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
            muted
            loop
            playsInline
            preload={slowNet ? 'none' : 'metadata'}
            onCanPlay={() => setVideoReady(true)}
            onPlaying={() => setVideoReady(true)}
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
