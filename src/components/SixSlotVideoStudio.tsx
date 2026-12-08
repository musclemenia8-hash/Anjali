import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Crop,
  Loader2,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { getAuthBearerHeaders } from '../services/storeService';
import type {
  Product,
  ProductVideo,
  VideoApprovalStatus,
  VideoDisplayAspectRatio,
} from '../types';

export const MAX_STUDIO_SLOTS = 6;

interface SixSlotVideoStudioProps {
  videos: ProductVideo[];
  adminProducts: Product[];
  productById: Map<string, Product>;
  analyzingId: string | null;
  savingId: string | null;
  onRunAiIdentify: (video: ProductVideo, openCropIfNeeded?: boolean) => Promise<void>;
  onOpenCropEditor: (video: ProductVideo) => void;
  onAssignProduct: (
    video: ProductVideo,
    productId: string | null,
    nextStatus?: VideoApprovalStatus
  ) => Promise<void>;
  onDeleteVideo: (video: ProductVideo) => Promise<void>;
  onSlotVideoCreatedOrReplaced: (
    newVideo: ProductVideo,
    replacedVideo: ProductVideo | null,
    openCropEditor: boolean,
    toastMessage: string
  ) => Promise<void>;
  onToast: (message: string) => void;
}

type SlotPipelineStage =
  | 'uploading'
  | 'analyzing'
  | 'cropping'
  | 'saving';

interface AnalyzeApiResponse {
  error?: string;
  detectedFeatures?: string;
  jewelleryType?: string;
  subjectMovement?: string;
  protectedVisualDetails?: string;
  compositionSummary?: string;
  recommendedAspectRatio?: VideoDisplayAspectRatio;
  autoCropFeasible?: boolean;
  needsManualReview?: boolean;
  suggestedProductId?: string | null;
  candidates?: Array<{
    productId: string;
    confidence: number;
    reason: string;
  }>;
  subjectFocusX?: number;
  subjectFocusY?: number;
  recommendedZoom?: number;
  hasEmbeddedAttribution?: boolean;
  recommendedBottomCropPercent?: number;
}

export const SixSlotVideoStudio: React.FC<SixSlotVideoStudioProps> = ({
  videos,
  adminProducts,
  productById,
  analyzingId,
  savingId,
  onRunAiIdentify,
  onOpenCropEditor,
  onAssignProduct,
  onDeleteVideo,
  onSlotVideoCreatedOrReplaced,
  onToast,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [targetSlot, setTargetSlot] = useState<number | null>(null);
  const [slotProcessing, setSlotProcessing] = useState<{
    slot: number;
    stage: SlotPipelineStage;
    detail: string;
  } | null>(null);
  const [playingSlotId, setPlayingSlotId] = useState<string | null>(null);

  // Map Slots 1..6 to their assigned ProductVideo
  const slotMap = useMemo(() => {
    const map = new Map<number, ProductVideo>();
    for (const v of videos) {
      if (
        typeof v.studioSlot === 'number' &&
        v.studioSlot >= 1 &&
        v.studioSlot <= MAX_STUDIO_SLOTS &&
        !map.has(v.studioSlot)
      ) {
        map.set(v.studioSlot, v);
      }
    }
    return map;
  }, [videos]);

  const filledCount = slotMap.size;
  const openCount = Math.max(0, MAX_STUDIO_SLOTS - filledCount);

  const triggerSlotFilePicker = (slotNumber: number) => {
    if (slotProcessing) return;
    setTargetSlot(slotNumber);
    fileInputRef.current?.click();
  };

  const handleSlotFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !targetSlot) return;

    const slotNumber = targetSlot;
    const replacedVideo = slotMap.get(slotNumber) || null;
    setTargetSlot(null);

    setSlotProcessing({
      slot: slotNumber,
      stage: 'uploading',
      detail: `Uploading "${file.name}" & probing dimensions...`,
    });

    try {
      const authHeaders = await getAuthBearerHeaders();
      const existingHashes = videos
        .filter((v) => v.id !== replacedVideo?.id)
        .map((v) => v.fileHash)
        .filter(Boolean);

      const formData = new FormData();
      formData.append('videos', file);
      formData.append('existingHashes', JSON.stringify(existingHashes));

      const uploadRes = await fetch('/api/admin/videos/upload', {
        method: 'POST',
        headers: authHeaders,
        body: formData,
      });

      const uploadData = (await uploadRes.json()) as {
        error?: string;
        uploaded?: Array<{
          duplicate: boolean;
          originalFilename: string;
          fileHash: string;
          error?: string;
          id?: string;
          videoUrl?: string;
          posterUrl?: string;
          format?: string;
          width?: number;
          height?: number;
          aspectRatio?: string;
          duration?: number;
        }>;
      };

      const item = uploadData.uploaded?.[0];
      if (!uploadRes.ok || !item) {
        onToast(uploadData.error || 'Video upload failed.');
        return;
      }

      if (item.duplicate) {
        onToast(
          item.error || 'This exact video already exists in the media library.'
        );
        return;
      }

      if (!item.id || !item.videoUrl) {
        onToast('Uploaded file metadata was incomplete.');
        return;
      }

      // Step 2: Automatic 5-Keyframe AI Video Analysis
      setSlotProcessing({
        slot: slotNumber,
        stage: 'analyzing',
        detail:
          'AI analyzing full video: jewellery details, movement, ratio & product match...',
      });

      let aiData: AnalyzeApiResponse | null = null;
      try {
        const aiRes = await fetch('/api/admin/videos/analyze', {
          method: 'POST',
          headers: {
            ...authHeaders,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            videoUrl: item.videoUrl,
            catalogue: adminProducts.map((p) => ({
              id: p.id,
              code: p.code,
              name: p.name,
              category: p.category,
              shortDescription: p.shortDescription,
              style: p.style,
            })),
          }),
        });
        if (aiRes.ok) {
          aiData = (await aiRes.json()) as AnalyzeApiResponse;
        }
      } catch {
        // Gracefully fall back to manual product selection & manual crop
        aiData = null;
      }

      const recommendedRatio: VideoDisplayAspectRatio =
        aiData?.recommendedAspectRatio || '4:5';
      const focusX = aiData?.subjectFocusX ?? 50;
      const focusY = aiData?.subjectFocusY ?? 46;
      const zoom = aiData?.recommendedZoom ?? 1;
      const bottomCropPct = aiData?.recommendedBottomCropPercent ?? 0;
      const autoCropFeasible = aiData ? aiData.autoCropFeasible !== false : false;

      // Step 3: Smart Auto-Crop if feasible; otherwise open Manual Crop Editor
      let croppedVideoUrl: string | undefined;
      let finalPosterUrl = item.posterUrl || '';
      let finalWidth = item.width || 576;
      let finalHeight = item.height || 1024;
      let shouldOpenManualCrop = !autoCropFeasible;

      if (autoCropFeasible) {
        setSlotProcessing({
          slot: slotNumber,
          stage: 'cropping',
          detail: `Smart auto-cropping to ${recommendedRatio} while protecting jewellery details...`,
        });
        try {
          const cropRes = await fetch('/api/admin/videos/crop', {
            method: 'POST',
            headers: {
              ...authHeaders,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              videoUrl: item.videoUrl,
              targetAspectRatio: recommendedRatio,
              focusX,
              focusY,
              zoom,
              bottomCropPercent: bottomCropPct,
              ownerAuthorized: true,
            }),
          });
          if (cropRes.ok) {
            const cropData = (await cropRes.json()) as {
              croppedVideoUrl?: string;
              posterUrl?: string;
              width?: number;
              height?: number;
            };
            if (cropData.croppedVideoUrl) {
              croppedVideoUrl = cropData.croppedVideoUrl;
              finalPosterUrl = cropData.posterUrl || finalPosterUrl;
              finalWidth = cropData.width || finalWidth;
              finalHeight = cropData.height || finalHeight;
            }
          } else {
            shouldOpenManualCrop = true;
          }
        } catch {
          shouldOpenManualCrop = true;
        }
      }

      // Step 4: Strict Product Matching Rule (Never attach to wrong product)
      const topCandidate = aiData?.candidates?.[0];
      const confidentMatchId =
        aiData &&
        !aiData.needsManualReview &&
        aiData.suggestedProductId &&
        topCandidate &&
        topCandidate.confidence >= 0.78
          ? aiData.suggestedProductId
          : null;

      const matchedProd = confidentMatchId
        ? productById.get(confidentMatchId) || null
        : null;

      setSlotProcessing({
        slot: slotNumber,
        stage: 'saving',
        detail: `Saving Slot ${slotNumber} to Firestore...`,
      });

      const newVideo: ProductVideo = {
        id: item.id,
        originalFilename: item.originalFilename,
        videoUrl: item.videoUrl,
        croppedVideoUrl,
        posterUrl: finalPosterUrl || matchedProd?.imageUrl || '',
        fileHash: item.fileHash,
        format: item.format || 'h264',
        width: finalWidth,
        height: finalHeight,
        aspectRatio: item.aspectRatio || '9:16',
        displayAspectRatio: recommendedRatio,
        duration: item.duration || 0,
        productId: confidentMatchId,
        aiSuggestedProductId:
          aiData?.suggestedProductId || topCandidate?.productId || null,
        aiConfidence: topCandidate?.confidence,
        aiDetectedFeatures: aiData?.detectedFeatures || undefined,
        aiCandidates: aiData?.candidates,
        aiRecommendedAspectRatio: recommendedRatio,
        aiMovementSummary: aiData?.subjectMovement || undefined,
        aiProtectedDetails: aiData?.protectedVisualDetails || undefined,
        aiCompositionNotes: aiData?.compositionSummary || undefined,
        autoCropFeasible,
        approvalStatus: confidentMatchId ? 'approved' : 'pending_match',
        bottomCropPercent: bottomCropPct,
        subjectFocusX: focusX,
        subjectFocusY: focusY,
        cropZoom: zoom,
        studioSlot: slotNumber,
        ownerAuthorizedCrop: Boolean(croppedVideoUrl),
        hasEmbeddedAttribution: Boolean(aiData?.hasEmbeddedAttribution),
        isHeroSelected: false,
        heroOrder: 0,
        displayOrder: 1,
      };

      const toastMsg = shouldOpenManualCrop
        ? `Slot ${slotNumber} uploaded — opening Manual Crop Editor to refine framing.`
        : matchedProd
          ? `Slot ${slotNumber} AI-matched to "${matchedProd.name}" (${recommendedRatio}) and published!`
          : `Slot ${slotNumber} analyzed (${recommendedRatio}) — please select the matching product manually.`;

      await onSlotVideoCreatedOrReplaced(
        newVideo,
        replacedVideo,
        shouldOpenManualCrop,
        toastMsg
      );
    } catch {
      onToast('Could not complete video upload and AI analysis.');
    } finally {
      setSlotProcessing(null);
    }
  };

  return (
    <section className="bg-[#F8F1E5] border border-[#B89A62]/65 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
      {/* Hidden File Input for Slot Upload / Replace */}
      <input
        ref={fileInputRef}
        type="file"
        accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
        onChange={(e) => void handleSlotFileSelected(e)}
        className="hidden"
      />

      {/* Studio Header & 6-Slot Capacity Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#B89A62]/35 pb-4">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.24em] uppercase text-[#B89A62]">
            AI PRODUCT VIDEO ANALYSIS · SMART AUTO-CROP · 6-SLOT STUDIO
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#34291F] mt-0.5">
            Featured Product Video Slots (Max {MAX_STUDIO_SLOTS})
          </h2>
          <p className="text-xs text-[#75685A] mt-1">
            Each upload is automatically analyzed for jewellery details,
            movement, protected focal regions, and optimal aspect ratio (1:1,
            4:5, 3:4, 9:16, 16:9). Original video files are always preserved.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="px-4 py-2.5 rounded-xl bg-[#F3E9D9] border border-[#B89A62]/60 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#75685A]">
              Active Slots
            </p>
            <p className="font-serif text-2xl font-bold text-[#34291F] tabular-nums leading-tight">
              {filledCount} / {MAX_STUDIO_SLOTS}
            </p>
          </div>
          <div className="px-4 py-2.5 rounded-xl bg-[#EFE5D5] border border-[#B89A62]/50 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#75685A]">
              Open Slots
            </p>
            <p className="font-serif text-2xl font-bold text-[#34291F] tabular-nums leading-tight">
              {openCount}
            </p>
          </div>
        </div>
      </div>

      {/* 6-Slot Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {[1, 2, 3, 4, 5, 6].map((slotNum) => {
          const vid = slotMap.get(slotNum) || null;
          const isProcessingThisSlot = slotProcessing?.slot === slotNum;

          // Processing State Card
          if (isProcessingThisSlot) {
            return (
              <div
                key={slotNum}
                className="rounded-xl bg-[#F3E9D9] border-2 border-[#B89A62] p-5 min-h-[340px] flex flex-col items-center justify-center text-center gap-3"
              >
                <span className="px-2.5 py-1 rounded bg-[#34291F] text-[#F3E9D9] text-[10px] font-semibold uppercase tracking-[0.18em]">
                  Slot {slotNum} · {slotProcessing.stage}
                </span>
                <Loader2 className="w-8 h-8 text-[#B89A62] animate-spin" />
                <p className="font-serif text-lg font-semibold text-[#34291F]">
                  AI Video Pipeline Running
                </p>
                <p className="text-xs text-[#75685A] max-w-xs leading-relaxed">
                  {slotProcessing.detail}
                </p>
              </div>
            );
          }

          // Open Slot Card (Slots 5 & 6 or any freed slot)
          if (!vid) {
            return (
              <div
                key={slotNum}
                className="rounded-xl bg-[#F3E9D9]/75 border border-dashed border-[#B89A62]/80 p-6 min-h-[340px] flex flex-col items-center justify-center text-center gap-3.5 transition-colors hover:border-[#34291F] hover:bg-[#F3E9D9]"
              >
                <span className="px-2.5 py-1 rounded bg-[#DFD0BE] text-[#34291F] text-[10px] font-semibold uppercase tracking-[0.18em]">
                  Slot {slotNum} · Available
                </span>
                <div className="w-12 h-12 rounded-full bg-[#F8F1E5] border border-[#B89A62]/65 flex items-center justify-center text-[#34291F]">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="space-y-1 max-w-xs">
                  <h3 className="font-serif text-xl font-semibold text-[#34291F]">
                    Open Upload Slot {slotNum}
                  </h3>
                  <p className="text-xs text-[#75685A] leading-relaxed">
                    Upload a product video anytime without affecting Slots 1–
                    {filledCount}. AI will analyze, match, and smart-crop
                    automatically.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={Boolean(slotProcessing)}
                  onClick={() => triggerSlotFilePicker(slotNum)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#34291F] hover:bg-[#241C14] disabled:opacity-50 text-[#F3E9D9] text-xs font-semibold uppercase tracking-[0.16em] rounded-[5px] cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-[#B89A62]" />
                  <span>Upload to Slot {slotNum}</span>
                </button>
              </div>
            );
          }

          // Populated Slot Card
          const linkedProd = vid.productId
            ? productById.get(vid.productId) || null
            : null;
          const isBusy =
            analyzingId === vid.id ||
            savingId === vid.id ||
            Boolean(slotProcessing);
          const isPlaying = playingSlotId === vid.id;
          const needsManualProduct =
            vid.approvalStatus !== 'approved' || !vid.productId;
          const activeRatio =
            vid.displayAspectRatio || vid.aiRecommendedAspectRatio || '4:5';

          return (
            <article
              key={slotNum}
              className="rounded-xl bg-[#F3E9D9] border border-[#B89A62]/65 overflow-hidden flex flex-col justify-between shadow-xs"
            >
              {/* Slot Top Bar */}
              <div className="px-3.5 py-2 bg-[#DFD0BE] border-b border-[#B89A62]/45 flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#34291F]">
                  Slot {slotNum}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-[#F8F1E5] border border-[#B89A62]/50 text-[10px] font-semibold text-[#34291F] tabular-nums">
                    {activeRatio} · {vid.duration}s
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-[0.12em] ${
                      needsManualProduct
                        ? 'bg-[#D9A69A] text-[#34291F]'
                        : 'bg-[#34291F] text-[#F3E9D9]'
                    }`}
                  >
                    {needsManualProduct ? 'Select Product' : 'AI Live'}
                  </span>
                </div>
              </div>

              {/* Lazy-Loaded Thumbnail Preview (Only loads video stream when Play is clicked) */}
              <div className="relative bg-[#1E120B] aspect-[4/3] overflow-hidden">
                {isPlaying ? (
                  <video
                    src={vid.croppedVideoUrl || vid.videoUrl}
                    poster={vid.posterUrl || linkedProd?.imageUrl}
                    controls
                    autoPlay
                    muted
                    playsInline
                    style={{
                      objectPosition: `${vid.subjectFocusX ?? 50}% ${
                        vid.subjectFocusY ?? 46
                      }%`,
                    }}
                    className={`w-full h-full ${
                      activeRatio === '16:9' ? 'object-contain' : 'object-cover'
                    }`}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setPlayingSlotId(vid.id)}
                    aria-label={`Play preview for Slot ${slotNum}`}
                    className="group relative w-full h-full block cursor-pointer"
                  >
                    <img
                      src={vid.posterUrl || linkedProd?.imageUrl}
                      alt={linkedProd?.name || vid.originalFilename}
                      loading="lazy"
                      className={`w-full h-full transition-transform duration-500 group-hover:scale-[1.03] ${
                        activeRatio === '16:9'
                          ? 'object-contain'
                          : 'object-cover'
                      }`}
                    />
                    <div className="absolute inset-0 bg-[#1E120B]/30 group-hover:bg-[#1E120B]/40 transition-colors flex items-center justify-center">
                      <span className="w-11 h-11 rounded-full bg-[#34291F]/90 border border-[#B89A62] text-[#F3E9D9] flex items-center justify-center shadow-lg">
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </span>
                    </div>
                    <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-[#1E120B]/80 text-[#F3E9D9] text-[10px] tabular-nums">
                      {vid.width}×{vid.height}
                    </span>
                  </button>
                )}
              </div>

              {/* Metadata, AI Readout & Product Assignment */}
              <div className="p-3.5 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-2.5">
                  {/* Assigned Product Box */}
                  {linkedProd ? (
                    <div className="flex items-center gap-2.5 p-2 rounded-lg bg-[#F8F1E5] border border-[#B89A62]/45">
                      <img
                        src={linkedProd.imageUrl}
                        alt={linkedProd.name}
                        loading="lazy"
                        className="w-10 h-10 rounded object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-serif text-base font-semibold text-[#34291F] truncate">
                          {linkedProd.name}
                        </p>
                        <p className="text-[11px] text-[#75685A] truncate">
                          {linkedProd.code} · {linkedProd.category}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-lg bg-[#D9A69A]/40 border border-[#34291F]/25 flex items-start gap-2 text-xs text-[#34291F]">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        AI confidence below threshold. Select the exact product
                        below to publish safely.
                      </span>
                    </div>
                  )}

                  {/* AI Protected Details & Analysis Note */}
                  {(vid.aiProtectedDetails || vid.aiDetectedFeatures) && (
                    <div className="text-[11px] text-[#34291F]/80 space-y-1 bg-[#F8F1E5]/70 rounded-lg p-2.5 border border-[#B89A62]/30">
                      {vid.aiProtectedDetails && (
                        <p className="flex items-start gap-1.5 leading-snug">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#B89A62] shrink-0 mt-0.5" />
                          <span>
                            <strong className="text-[#34291F]">Protected:</strong>{' '}
                            {vid.aiProtectedDetails}
                          </span>
                        </p>
                      )}
                      {vid.aiCompositionNotes && (
                        <p className="text-[#75685A] leading-snug line-clamp-2">
                          {vid.aiCompositionNotes}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Quick Candidate Buttons when pending */}
                  {needsManualProduct &&
                    vid.aiCandidates &&
                    vid.aiCandidates.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {vid.aiCandidates.map((cand) => {
                          const p = productById.get(cand.productId);
                          if (!p) return null;
                          return (
                            <button
                              key={cand.productId}
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void onAssignProduct(vid, p.id, 'approved')
                              }
                              className="px-2 py-1 rounded bg-[#F8F1E5] hover:bg-[#34291F] hover:text-[#F3E9D9] border border-[#B89A62]/60 text-[10px] font-semibold text-[#34291F] cursor-pointer"
                            >
                              Match: {p.name} ({Math.round(cand.confidence * 100)}
                              %)
                            </button>
                          );
                        })}
                      </div>
                    )}

                  {/* Edit Assigned Product Selector */}
                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#75685A] mb-1">
                      Assigned Product
                    </label>
                    <select
                      value={vid.productId || ''}
                      disabled={isBusy}
                      onChange={(e) => {
                        const nextId = e.target.value || null;
                        void onAssignProduct(
                          vid,
                          nextId,
                          nextId ? 'approved' : 'pending_match'
                        );
                      }}
                      className="w-full px-2.5 py-1.5 rounded-md bg-[#F8F1E5] border border-[#B89A62]/55 text-xs text-[#34291F]"
                    >
                      <option value="">— Select Product Manually —</option>
                      {adminProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code} — {p.name} ({p.category})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Slot Actions Bar: Crop Editor, AI Analyze, Replace, Delete */}
                <div className="pt-2.5 border-t border-[#B89A62]/35 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onOpenCropEditor(vid)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[4px] bg-[#34291F] hover:bg-[#241C14] text-[#F3E9D9] text-[10px] font-semibold uppercase tracking-[0.12em] cursor-pointer disabled:opacity-50"
                  >
                    <Crop className="w-3 h-3 text-[#B89A62]" />
                    <span>Crop</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void onRunAiIdentify(vid, true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[4px] bg-[#F8F1E5] hover:bg-[#DFD0BE] border border-[#B89A62]/60 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#34291F] cursor-pointer disabled:opacity-50"
                  >
                    {analyzingId === vid.id ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Sparkles className="w-3 h-3 text-[#B89A62]" />
                    )}
                    <span>AI Scan</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => triggerSlotFilePicker(slotNum)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[4px] bg-[#F8F1E5] hover:bg-[#DFD0BE] border border-[#B89A62]/60 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#34291F] cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Replace</span>
                  </button>

                  {needsManualProduct && vid.productId && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void onAssignProduct(vid, vid.productId, 'approved')
                      }
                      className="inline-flex items-center gap-1 px-2 py-1.5 rounded-[4px] bg-[#B89A62] text-[#34291F] text-[10px] font-semibold uppercase tracking-[0.12em] cursor-pointer"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Publish</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void onDeleteVideo(vid)}
                    title="Delete video from this slot (frees slot without touching product)"
                    className="ml-auto inline-flex items-center gap-1 px-2 py-1.5 rounded-[4px] text-[10px] font-semibold uppercase text-[#75685A] hover:text-[#34291F] hover:bg-[#D9A69A]/45 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
