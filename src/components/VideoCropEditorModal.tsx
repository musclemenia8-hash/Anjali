import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Crop,
  Loader2,
  Monitor,
  Move,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Square,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getAuthBearerHeaders } from '../services/storeService';
import type {
  Product,
  ProductVideo,
  VideoDisplayAspectRatio,
} from '../types';

interface VideoCropEditorModalProps {
  video: ProductVideo;
  linkedProduct?: Product | null;
  onClose: () => void;
  onSaved: (updated: ProductVideo, message: string) => Promise<void>;
  onError: (message: string) => void;
}

const ASPECT_OPTIONS: Array<{
  id: VideoDisplayAspectRatio;
  label: string;
  sublabel: string;
  ratioValue: number;
  cssAspect: string;
}> = [
  {
    id: '1:1',
    label: '1:1',
    sublabel: 'Square',
    ratioValue: 1,
    cssAspect: 'aspect-square',
  },
  {
    id: '4:5',
    label: '4:5',
    sublabel: 'Portrait',
    ratioValue: 4 / 5,
    cssAspect: 'aspect-[4/5]',
  },
  {
    id: '3:4',
    label: '3:4',
    sublabel: 'Portrait',
    ratioValue: 3 / 4,
    cssAspect: 'aspect-[3/4]',
  },
  {
    id: '9:16',
    label: '9:16',
    sublabel: 'Vertical',
    ratioValue: 9 / 16,
    cssAspect: 'aspect-[9/16]',
  },
  {
    id: '16:9',
    label: '16:9',
    sublabel: 'Landscape',
    ratioValue: 16 / 9,
    cssAspect: 'aspect-[16/9]',
  },
];

type PreviewSurface = 'gallery' | 'card' | 'mobile';

export const VideoCropEditorModal: React.FC<VideoCropEditorModalProps> = ({
  video,
  linkedProduct,
  onClose,
  onSaved,
  onError,
}) => {
  const [selectedRatio, setSelectedRatio] = useState<VideoDisplayAspectRatio>(
    video.displayAspectRatio || video.aiRecommendedAspectRatio || '4:5'
  );
  const [focusX, setFocusX] = useState<number>(video.subjectFocusX ?? 50);
  const [focusY, setFocusY] = useState<number>(video.subjectFocusY ?? 46);
  const [zoom, setZoom] = useState<number>(video.cropZoom ?? 1);
  const [bottomCropPct, setBottomCropPct] = useState<number>(
    video.bottomCropPercent || 0
  );
  const [ownerAuthorized, setOwnerAuthorized] = useState<boolean>(
    video.ownerAuthorizedCrop || true
  );
  const [previewSurface, setPreviewSurface] =
    useState<PreviewSurface>('gallery');
  const [rendering, setRendering] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);

  // Drag-to-reposition state on the live preview frame
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    startFocusX: number;
    startFocusY: number;
  } | null>(null);

  const selectedOption =
    ASPECT_OPTIONS.find((opt) => opt.id === selectedRatio) || ASPECT_OPTIONS[1];

  // Calculate exact expected output resolution matching server ffmpeg crop math
  const outputDimensions = useMemo(() => {
    const srcW = Math.max(160, video.width || 576);
    const srcH = Math.max(160, video.height || 1024);
    const usableW = Math.floor(srcW / 2) * 2;
    const usableH = Math.max(
      160,
      Math.floor((srcH * (100 - bottomCropPct)) / 100 / 2) * 2
    );
    const usableRatio = usableW / usableH;
    const targetRatio = selectedOption.ratioValue;

    let baseW = usableW;
    let baseH = usableH;
    if (usableRatio > targetRatio) {
      baseH = usableH;
      baseW = usableH * targetRatio;
    } else {
      baseW = usableW;
      baseH = usableW / targetRatio;
    }

    const outW = Math.max(
      160,
      Math.min(usableW, Math.floor(baseW / zoom / 2) * 2)
    );
    const outH = Math.max(
      160,
      Math.min(usableH, Math.floor(baseH / zoom / 2) * 2)
    );
    return { width: outW, height: outH, usableW, usableH };
  }, [video.width, video.height, bottomCropPct, selectedOption.ratioValue, zoom]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startFocusX: focusX,
      startFocusY: focusY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.clientX;
    const dy = e.clientY - dragStartRef.current.clientY;
    // Dragging image right moves focal point left (natural pan feel)
    const nextX = Math.max(
      0,
      Math.min(100, Math.round(dragStartRef.current.startFocusX - dx * 0.35))
    );
    const nextY = Math.max(
      0,
      Math.min(100, Math.round(dragStartRef.current.startFocusY - dy * 0.35))
    );
    setFocusX(nextX);
    setFocusY(nextY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartRef.current) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      dragStartRef.current = null;
    }
  };

  const handleApplyAiRecommended = () => {
    setSelectedRatio(video.aiRecommendedAspectRatio || '4:5');
    setFocusX(50);
    setFocusY(video.subjectFocusY ?? 46);
    setZoom(1);
    setBottomCropPct(video.bottomCropPercent || 0);
  };

  const handleResetOriginal = () => {
    setSelectedRatio(video.aiRecommendedAspectRatio || '9:16');
    setFocusX(50);
    setFocusY(46);
    setZoom(1);
    setBottomCropPct(0);
  };

  const handleSaveFramingOnly = async () => {
    setSavingDraft(true);
    try {
      const updated: ProductVideo = {
        ...video,
        displayAspectRatio: selectedRatio,
        subjectFocusX: focusX,
        subjectFocusY: focusY,
        cropZoom: zoom,
      };
      await onSaved(
        updated,
        `Saved ${selectedRatio} framing position (${focusX}%, ${focusY}%, ${zoom.toFixed(2)}×).`
      );
      onClose();
    } finally {
      setSavingDraft(false);
    }
  };

  const handleRenderCroppedVideo = async () => {
    if (!ownerAuthorized) {
      onError('Please confirm cropping approval before rendering.');
      return;
    }
    setRendering(true);
    try {
      const authHeaders = await getAuthBearerHeaders();
      const res = await fetch('/api/admin/videos/crop', {
        method: 'POST',
        headers: {
          ...authHeaders,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          videoUrl: video.videoUrl,
          targetAspectRatio: selectedRatio,
          focusX,
          focusY,
          zoom,
          bottomCropPercent: bottomCropPct,
          ownerAuthorized: true,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        croppedVideoUrl?: string;
        posterUrl?: string;
        bottomCropPercent?: number;
        displayAspectRatio?: VideoDisplayAspectRatio;
        width?: number;
        height?: number;
      };

      if (!res.ok || !data.croppedVideoUrl) {
        onError(data.error || 'Could not render cropped video.');
        return;
      }

      const updated: ProductVideo = {
        ...video,
        croppedVideoUrl: data.croppedVideoUrl,
        posterUrl: data.posterUrl || video.posterUrl,
        displayAspectRatio: selectedRatio,
        width: data.width || outputDimensions.width,
        height: data.height || outputDimensions.height,
        bottomCropPercent: data.bottomCropPercent ?? bottomCropPct,
        subjectFocusX: focusX,
        subjectFocusY: focusY,
        cropZoom: zoom,
        ownerAuthorizedCrop: true,
      };

      await onSaved(
        updated,
        `Rendered ${selectedRatio} smart-cropped video (${updated.width}×${updated.height}). Original file preserved.`
      );
      onClose();
    } catch {
      onError('Network error while rendering cropped video.');
    } finally {
      setRendering(false);
    }
  };

  // Preview frame container class based on selected ratio & preview surface
  const previewContainerClass = useMemo(() => {
    const ratioClass = selectedOption.cssAspect;
    if (previewSurface === 'mobile') {
      return `${ratioClass} max-w-[230px] w-full`;
    }
    if (selectedRatio === '16:9') {
      return `${ratioClass} w-full`;
    }
    if (selectedRatio === '9:16') {
      return `${ratioClass} max-w-[240px] w-full`;
    }
    return `${ratioClass} max-w-[300px] w-full`;
  }, [previewSurface, selectedOption.cssAspect, selectedRatio]);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1E120B]/80 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Smart AI and Manual Video Crop Editor"
    >
      <div className="w-full max-w-5xl max-h-[94vh] overflow-y-auto bg-[#F8F1E5] border border-[#B89A62]/75 rounded-2xl p-5 sm:p-6 space-y-5 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#B89A62]/40 pb-4">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-[0.24em] uppercase text-[#B89A62]">
              SMART AI &amp; MANUAL VIDEO CROP EDITOR · ORIGINAL FILE PRESERVED
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#34291F] truncate">
              {linkedProduct ? linkedProduct.name : video.originalFilename}
            </h2>
            <p className="text-xs text-[#75685A] mt-0.5 tabular-nums">
              Source: {video.originalFilename} ({video.aspectRatio}) · Duration{' '}
              {video.duration}s · Target Output: {selectedRatio} (
              {outputDimensions.width}×{outputDimensions.height}px)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close crop editor"
            className="p-1.5 text-[#75685A] hover:text-[#34291F] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* AI Intelligence Banner */}
        {(video.aiProtectedDetails ||
          video.aiMovementSummary ||
          video.aiCompositionNotes) && (
          <div className="p-3.5 rounded-xl bg-[#F3E9D9] border border-[#B89A62]/55 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {video.aiProtectedDetails && (
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#34291F] flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#B89A62]" />
                  <span>Protected Jewellery Details</span>
                </p>
                <p className="text-[#34291F]/80 mt-1 leading-relaxed">
                  {video.aiProtectedDetails}
                </p>
              </div>
            )}
            {video.aiMovementSummary && (
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#34291F]">
                  Detected Movement
                </p>
                <p className="text-[#34291F]/80 mt-1 leading-relaxed">
                  {video.aiMovementSummary}
                </p>
              </div>
            )}
            {video.aiCompositionNotes && (
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#34291F]">
                  AI Composition Note
                </p>
                <p className="text-[#34291F]/80 mt-1 leading-relaxed">
                  {video.aiCompositionNotes}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Aspect Ratio Selector Bar (All 5 Supported Ratios) */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#34291F]">
              1. Choose Target Display Aspect Ratio
            </p>
            <div className="flex items-center gap-2">
              {video.aiRecommendedAspectRatio && (
                <button
                  type="button"
                  onClick={handleApplyAiRecommended}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#F3E9D9] hover:bg-[#DFD0BE] border border-[#B89A62]/60 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#34291F] cursor-pointer"
                >
                  <Sparkles className="w-3 h-3 text-[#B89A62]" />
                  <span>Apply AI ({video.aiRecommendedAspectRatio})</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleResetOriginal}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#B89A62]/50 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#75685A] hover:text-[#34291F] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {ASPECT_OPTIONS.map((opt) => {
              const active = selectedRatio === opt.id;
              const isAiPick = video.aiRecommendedAspectRatio === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedRatio(opt.id)}
                  className={`relative px-3 py-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                    active
                      ? 'bg-[#34291F] text-[#F3E9D9] border-[#34291F]'
                      : 'bg-[#F3E9D9] text-[#34291F] border-[#B89A62]/55 hover:border-[#34291F]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold tabular-nums">
                      {opt.label}
                    </span>
                    {isAiPick && (
                      <span
                        className={`text-[9px] font-semibold uppercase tracking-[0.1em] px-1.5 py-0.5 rounded ${
                          active
                            ? 'bg-[#B89A62] text-[#34291F]'
                            : 'bg-[#34291F] text-[#F3E9D9]'
                        }`}
                      >
                        AI Best
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-[11px] mt-0.5 ${
                      active ? 'text-[#F3E9D9]/80' : 'text-[#75685A]'
                    }`}
                  >
                    {opt.sublabel}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Side-by-Side Original Video vs Interactive Live Website Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* Left: Original Source Video */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#75685A]">
                Original Uncropped Source
              </p>
              <span className="text-[11px] text-[#75685A] tabular-nums">
                Original Ratio: {video.aspectRatio}
              </span>
            </div>
            <div className="p-4 rounded-xl bg-[#EFE5D5] border border-[#B89A62]/45 flex items-center justify-center min-h-[320px]">
              <div className="relative rounded-lg overflow-hidden border border-[#B89A62]/60 bg-[#1E120B] max-w-[230px] w-full aspect-[9/16]">
                <video
                  src={video.videoUrl}
                  poster={video.posterUrl}
                  controls
                  muted
                  loop
                  playsInline
                  className="w-full h-full object-contain"
                />
                {bottomCropPct > 0 && (
                  <div
                    style={{ height: `${bottomCropPct}%` }}
                    className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#34291F]/70 border-t-2 border-dashed border-[#D9A69A] flex items-center justify-center text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F3E9D9]"
                  >
                    Bottom {bottomCropPct}% Trimmed
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right: Live Interactive Website Preview (Drag to Reposition) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#34291F] flex items-center gap-1.5">
                <Move className="w-3.5 h-3.5 text-[#B89A62]" />
                <span>Live Website Preview (Drag to Reposition)</span>
              </p>
              <div className="inline-flex items-center gap-1 bg-[#F3E9D9] border border-[#B89A62]/50 p-0.5 rounded-md">
                {(
                  [
                    { id: 'gallery', label: 'Gallery', icon: Monitor },
                    { id: 'card', label: 'Card', icon: Square },
                    { id: 'mobile', label: 'Mobile', icon: Smartphone },
                  ] as const
                ).map((mode) => {
                  const Icon = mode.icon;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setPreviewSurface(mode.id)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-semibold uppercase tracking-[0.12em] cursor-pointer ${
                        previewSurface === mode.id
                          ? 'bg-[#34291F] text-[#F3E9D9]'
                          : 'text-[#34291F]'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      <span>{mode.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#EFE5D5] border border-[#B89A62]/55 flex flex-col items-center justify-center min-h-[320px] gap-3">
              {/* Realistic Website Frame Mockup */}
              <div
                className={`rounded-xl overflow-hidden border-2 border-[#34291F] bg-[#1E120B] shadow-lg select-none cursor-grab active:cursor-grabbing relative ${previewContainerClass}`}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
              >
                <video
                  src={video.videoUrl}
                  poster={video.posterUrl}
                  autoPlay
                  muted
                  loop
                  playsInline
                  style={{
                    objectPosition: `${focusX}% ${focusY}%`,
                    transform: `scale(${
                      zoom * (1 + bottomCropPct / 100)
                    })`,
                    transformOrigin: `${focusX}% ${
                      bottomCropPct > 0 ? Math.max(0, focusY - 12) : focusY
                    }%`,
                  }}
                  className="w-full h-full object-cover pointer-events-none"
                />
                {/* Subtle rule-of-thirds alignment guide */}
                <div className="pointer-events-none absolute inset-0 border border-[#F3E9D9]/25">
                  <div className="absolute inset-y-0 left-1/3 border-l border-[#F3E9D9]/15" />
                  <div className="absolute inset-y-0 left-2/3 border-l border-[#F3E9D9]/15" />
                  <div className="absolute inset-x-0 top-1/3 border-t border-[#F3E9D9]/15" />
                  <div className="absolute inset-x-0 top-2/3 border-t border-[#F3E9D9]/15" />
                </div>
                <span className="pointer-events-none absolute top-2 left-2 px-2 py-0.5 rounded bg-[#1E120B]/75 border border-[#B89A62]/60 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F3E9D9] tabular-nums">
                  {selectedRatio} · {zoom.toFixed(2)}×
                </span>
              </div>

              {linkedProduct && (
                <div className="w-full max-w-[300px] px-3 py-2 rounded-lg bg-[#F8F1E5] border border-[#B89A62]/45 flex items-center justify-between text-xs">
                  <span className="font-serif font-semibold text-[#34291F] truncate">
                    {linkedProduct.name}
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#75685A] shrink-0 ml-2">
                    {linkedProduct.code}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Precision Pan, Zoom & Edge Trim Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 rounded-xl bg-[#F3E9D9] border border-[#B89A62]/50">
          {/* Horizontal Position X */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-[0.12em] text-[#34291F]">
                Horizontal Pos (X)
              </span>
              <span className="font-semibold text-[#34291F] tabular-nums">
                {focusX}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={focusX}
              onChange={(e) => setFocusX(Number(e.target.value))}
              className="w-full accent-[#34291F]"
            />
          </div>

          {/* Vertical Position Y */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-[0.12em] text-[#34291F]">
                Vertical Pos (Y)
              </span>
              <span className="font-semibold text-[#34291F] tabular-nums">
                {focusY}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={focusY}
              onChange={(e) => setFocusY(Number(e.target.value))}
              className="w-full accent-[#34291F]"
            />
          </div>

          {/* Zoom In / Zoom Out */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-[0.12em] text-[#34291F]">
                Zoom Level
              </span>
              <span className="font-semibold text-[#34291F] tabular-nums">
                {zoom.toFixed(2)}×
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setZoom((z) => Math.max(1, Math.round((z - 0.1) * 100) / 100))
                }
                aria-label="Zoom out"
                className="p-1 rounded border border-[#B89A62]/60 text-[#34291F] hover:bg-[#DFD0BE] cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <input
                type="range"
                min={1}
                max={2.2}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="w-full accent-[#34291F]"
              />
              <button
                type="button"
                onClick={() =>
                  setZoom((z) =>
                    Math.min(2.2, Math.round((z + 0.1) * 100) / 100)
                  )
                }
                aria-label="Zoom in"
                className="p-1 rounded border border-[#B89A62]/60 text-[#34291F] hover:bg-[#DFD0BE] cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Bottom Edge Trim */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-[0.12em] text-[#34291F]">
                Bottom Safe Trim
              </span>
              <span className="font-semibold text-[#34291F] tabular-nums">
                {bottomCropPct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={20}
              value={bottomCropPct}
              onChange={(e) => setBottomCropPct(Number(e.target.value))}
              className="w-full accent-[#34291F]"
            />
          </div>
        </div>

        {/* Auto-crop Warning if AI flagged manual review */}
        {video.autoCropFeasible === false && (
          <div className="p-3 rounded-xl bg-[#D9A69A]/45 border border-[#34291F]/25 flex items-start gap-2 text-xs text-[#34291F]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>
              <strong>Manual Framing Recommended:</strong> AI analysis detected
              wide movement or jewellery near the frame edges. Adjust position
              and aspect ratio above until the complete piece stays comfortably
              visible.
            </p>
          </div>
        )}

        {/* Confirmation Checkbox */}
        <label className="flex items-start gap-2.5 text-xs text-[#34291F] cursor-pointer">
          <input
            type="checkbox"
            checked={ownerAuthorized}
            onChange={(e) => setOwnerAuthorized(e.target.checked)}
            className="mt-0.5 accent-[#34291F]"
          />
          <span>
            I approve this {selectedRatio} preview framing for desktop and
            mobile product galleries (the original uncropped video file stays
            preserved in the media archive).
          </span>
        </label>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[#B89A62]/35">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 border border-[#34291F]/35 text-[#34291F] text-xs font-semibold uppercase tracking-[0.16em] rounded-[4px] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={savingDraft || rendering}
            onClick={() => void handleSaveFramingOnly()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#DFD0BE] hover:bg-[#D1BEAA] text-[#34291F] text-xs font-semibold uppercase tracking-[0.14em] rounded-[4px] cursor-pointer disabled:opacity-50"
          >
            {savingDraft ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Check className="w-3.5 h-3.5" />
            )}
            <span>Save Framing Only</span>
          </button>
          <button
            type="button"
            disabled={rendering || !ownerAuthorized}
            onClick={() => void handleRenderCroppedVideo()}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#34291F] hover:bg-[#241C14] disabled:opacity-45 text-[#F3E9D9] text-xs font-semibold uppercase tracking-[0.16em] rounded-[4px] cursor-pointer"
          >
            {rendering ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Rendering {selectedRatio} MP4...</span>
              </>
            ) : (
              <>
                <Crop className="w-4 h-4 text-[#B89A62]" />
                <span>
                  Render &amp; Save {selectedRatio} Video
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
