import React, { useEffect, useRef, useState } from 'react';

interface ShowcaseVideoProps {
  src: string;
  webmSrc?: string;
  poster?: string;
  ariaLabel: string;
  /**
   * 9:16 vertical videos cropped ~20% from top and ~20% from bottom leave
   * exactly 60% of the original height -> aspect ratio 9 / (16 * 0.60) = 15 / 16.
   * With object-cover + object-center, CSS crops exactly 20% top & 20% bottom
   * with zero distortion and zero stretching.
   */
  focusY?: number;
  maxWidthClass?: string;
}

export const ShowcaseVideo: React.FC<ShowcaseVideoProps> = ({
  src,
  webmSrc,
  poster,
  ariaLabel,
  focusY = 50,
  maxWidthClass = 'max-w-[480px]',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [shouldLoad, setShouldLoad] = useState(false);

  // Lazy-mount video source only when user scrolls within 260px of this section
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
      { rootMargin: '260px 0px' }
    );
    loadObserver.observe(container);
    return () => loadObserver.disconnect();
  }, []);

  // Play only while visible in viewport; pause immediately off-screen for smooth scrolling
  useEffect(() => {
    if (!shouldLoad) return;
    const container = containerRef.current;
    const video = videoRef.current;
    if (!container || !video || typeof IntersectionObserver === 'undefined') {
      return;
    }

    const playObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries[0]?.isIntersecting ?? false;
        if (visible) {
          void video.play().catch(() => {});
        } else {
          video.pause();
        }
      },
      { threshold: 0.25 }
    );

    playObserver.observe(container);
    return () => playObserver.disconnect();
  }, [shouldLoad, src]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${maxWidthClass} mx-auto rounded-2xl overflow-hidden border border-[#B08B4F]/55 bg-[#1E120B] shadow-[0_14px_34px_rgba(30,18,11,0.18)]`}
    >
      <div className="relative w-full aspect-[15/16] overflow-hidden">
        {shouldLoad ? (
          <video
            ref={videoRef}
            poster={poster}
            aria-label={ariaLabel}
            muted
            loop
            playsInline
            preload="metadata"
            style={{ objectPosition: `50% ${focusY}%` }}
            className="w-full h-full object-cover block"
          >
            {webmSrc && <source src={webmSrc} type="video/webm" />}
            <source src={src} type="video/mp4" />
          </video>
        ) : (
          poster && (
            <img
              src={poster}
              alt={ariaLabel}
              loading="lazy"
              decoding="async"
              style={{ objectPosition: `50% ${focusY}%` }}
              className="w-full h-full object-cover block"
            />
          )
        )}
      </div>
    </div>
  );
};
