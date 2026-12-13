import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  CloudUpload,
  Crop,
  Film,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { INITIAL_VIDEOS } from '../data/initialVideos';
import { SixSlotVideoStudio } from './SixSlotVideoStudio';
import { VideoCropEditorModal } from './VideoCropEditorModal';
import {
  deleteVideoAdmin,
  fetchAllVideosAdmin,
  getAuthBearerHeaders,
  saveStorefrontConfigAdmin,
  saveVideoAdmin,
  syncVideosToCloudAdmin,
} from '../services/storeService';
import type {
  Product,
  ProductVideo,
  StorefrontConfig,
  VideoApprovalStatus,
} from '../types';

interface AdminVideoManagerProps {
  adminProducts: Product[];
  cmsDraft: StorefrontConfig;
  onCmsDraftChange: (next: StorefrontConfig) => void;
}

type LibraryFilter = 'all' | 'approved' | 'pending_match' | 'flagged';

interface UploadQueueItem {
  localId: string;
  file: File;
  status: 'queued' | 'uploading' | 'done' | 'duplicate' | 'error';
  message?: string;
}

export const AdminVideoManager: React.FC<AdminVideoManagerProps> = ({
  adminProducts,
  cmsDraft,
  onCmsDraftChange,
}) => {
  const { refreshVideos, refreshConfig, showToast } = useStore();

  const [videos, setVideos] = useState<ProductVideo[]>(INITIAL_VIDEOS);
  const [cloudVideosSynced, setCloudVideosSynced] = useState(false);
  const [loading, setLoading] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [publishingHero, setPublishingHero] = useState(false);

  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  // Batch upload state (max 15 files per session)
  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([]);
  const [uploadingBatch, setUploadingBatch] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Smart AI & Manual Video Crop Editor Modal state
  const [studioVideo, setStudioVideo] = useState<ProductVideo | null>(null);

  const productById = useMemo(
    () => new Map(adminProducts.map((p) => [p.id, p])),
    [adminProducts]
  );

  const loadVideos = async () => {
    setLoading(true);
    const replacedVideoIds = new Set([
      'vid-vn112348-panan-chandrika',
      'vid-wa0183',
      'vid-wa0181',
      'vid-slot2-chandrakala',
    ]);
    const localVideoById = new Map(INITIAL_VIDEOS.map((v) => [v.id, v]));
    try {
      const cloud = await fetchAllVideosAdmin();
      if (cloud.length > 0) {
        const cleanedCloud = cloud
          .filter((v) => !replacedVideoIds.has(v.id))
          .map((v) =>
            v.id === 'vid-wa0164' && !v.productId
              ? localVideoById.get('vid-wa0164') || v
              : v
          );
        const cloudIds = new Set(cleanedCloud.map((v) => v.id));
        const newLocalEntries = INITIAL_VIDEOS.filter(
          (v) => !cloudIds.has(v.id)
        );
        setVideos([...cleanedCloud, ...newLocalEntries]);
        setCloudVideosSynced(newLocalEntries.length === 0);
      } else {
        setVideos(INITIAL_VIDEOS);
        setCloudVideosSynced(false);
      }
    } catch {
      setVideos(INITIAL_VIDEOS);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadVideos();
  }, []);

  // KPIs
  const stats = useMemo(() => {
    const approved = videos.filter((v) => v.approvalStatus === 'approved');
    const pending = videos.filter((v) => v.approvalStatus === 'pending_match');
    const flagged = videos.filter(
      (v) =>
        v.approvalStatus === 'duplicate_flagged' ||
        v.approvalStatus === 'rejected'
    );
    const heroSelected = approved
      .filter((v) => v.isHeroSelected)
      .sort((a, b) => (a.heroOrder || 99) - (b.heroOrder || 99));
    return {
      total: videos.length,
      approvedCount: approved.length,
      pendingCount: pending.length,
      flaggedCount: flagged.length,
      heroSelected,
    };
  }, [videos]);

  const filteredVideos = useMemo(() => {
    if (filter === 'approved') {
      return videos.filter((v) => v.approvalStatus === 'approved');
    }
    if (filter === 'pending_match') {
      return videos.filter((v) => v.approvalStatus === 'pending_match');
    }
    if (filter === 'flagged') {
      return videos.filter(
        (v) =>
          v.approvalStatus === 'duplicate_flagged' ||
          v.approvalStatus === 'rejected'
      );
    }
    return videos;
  }, [filter, videos]);

  const handleSyncVideosToCloud = async () => {
    setSyncingCloud(true);
    try {
      await syncVideosToCloudAdmin(videos);
      setCloudVideosSynced(true);
      await refreshVideos();
      showToast(
        `Synced all ${videos.length} videos into Firestore video library.`
      );
    } catch {
      showToast('Could not sync video library to Firestore.');
    } finally {
      setSyncingCloud(false);
    }
  };

  const persistVideoUpdate = async (
    updated: ProductVideo,
    successMessage?: string
  ) => {
    setSavingId(updated.id);
    try {
      await saveVideoAdmin(updated);
      setVideos((prev) =>
        prev.map((v) => (v.id === updated.id ? updated : v))
      );
      await refreshVideos();
      if (successMessage) showToast(successMessage);
    } catch {
      showToast('Failed to save video update to Firestore.');
    } finally {
      setSavingId(null);
    }
  };

  // Batch upload selection (max 15 videos per session)
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;
    const capped = selected.slice(0, 15);
    if (selected.length > 15) {
      showToast('Batch upload supports up to 15 videos per session.');
    }
    setUploadQueue(
      capped.map((file, idx) => ({
        localId: `up-${Date.now()}-${idx}`,
        file,
        status: 'queued',
      }))
    );
    e.target.value = '';
  };

  const handleRunBatchUpload = async (retryOnly = false) => {
    const targets = uploadQueue.filter((item) =>
      retryOnly ? item.status === 'error' : item.status === 'queued'
    );
    if (targets.length === 0) return;

    setUploadingBatch(true);
    const existingHashes = videos.map((v) => v.fileHash).filter(Boolean);

    try {
      const authHeaders = await getAuthBearerHeaders();
      const formData = new FormData();
      targets.forEach((t) => formData.append('videos', t.file));
      formData.append('existingHashes', JSON.stringify(existingHashes));

      setUploadQueue((prev) =>
        prev.map((item) =>
          targets.some((t) => t.localId === item.localId)
            ? { ...item, status: 'uploading', message: 'Uploading & probing...' }
            : item
        )
      );

      const res = await fetch('/api/admin/videos/upload', {
        method: 'POST',
        headers: authHeaders,
        body: formData,
      });

      const data = (await res.json()) as {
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

      if (!res.ok || !Array.isArray(data.uploaded)) {
        const errMsg = data.error || 'Batch upload failed.';
        setUploadQueue((prev) =>
          prev.map((item) =>
            targets.some((t) => t.localId === item.localId)
              ? { ...item, status: 'error', message: errMsg }
              : item
          )
        );
        showToast(errMsg);
        return;
      }

      const newlyCreated: ProductVideo[] = [];
      for (const result of data.uploaded) {
        if (result.duplicate) {
          setUploadQueue((prev) =>
            prev.map((item) =>
              item.file.name === result.originalFilename
                ? {
                    ...item,
                    status: 'duplicate',
                    message: result.error || 'Duplicate skipped.',
                  }
                : item
            )
          );
          continue;
        }

        if (result.id && result.videoUrl) {
          const newVid: ProductVideo = {
            id: result.id,
            originalFilename: result.originalFilename,
            videoUrl: result.videoUrl,
            posterUrl: result.posterUrl || '',
            fileHash: result.fileHash,
            format: result.format || 'mp4',
            width: result.width || 576,
            height: result.height || 1024,
            aspectRatio: result.aspectRatio || '9:16',
            duration: result.duration || 0,
            productId: null,
            aiSuggestedProductId: null,
            approvalStatus: 'pending_match', // NEVER auto-published before AI & owner review
            bottomCropPercent: 0,
            subjectFocusY: 46,
            ownerAuthorizedCrop: false,
            hasEmbeddedAttribution: false,
            isHeroSelected: false,
            heroOrder: 0,
            displayOrder: 1,
          };
          await saveVideoAdmin(newVid);
          newlyCreated.push(newVid);

          setUploadQueue((prev) =>
            prev.map((item) =>
              item.file.name === result.originalFilename
                ? {
                    ...item,
                    status: 'done',
                    message: 'Added to Pending Product Match queue.',
                  }
                : item
            )
          );
        }
      }

      if (newlyCreated.length > 0) {
        setVideos((prev) => [...newlyCreated, ...prev]);
        setFilter('pending_match');
        showToast(
          `Uploaded ${newlyCreated.length} new video(s). Run AI Identify or assign products manually.`
        );
      }
    } catch {
      setUploadQueue((prev) =>
        prev.map((item) =>
          item.status === 'uploading'
            ? { ...item, status: 'error', message: 'Upload error. Click retry.' }
            : item
        )
      );
      showToast('Upload interrupted. You can retry failed files.');
    } finally {
      setUploadingBatch(false);
    }
  };

  // Run real server-side 5-Keyframe Gemini AI Video Analysis & Smart Framing
  const handleRunAiIdentify = async (
    video: ProductVideo,
    openCropIfNeeded = false
  ) => {
    setAnalyzingId(video.id);
    try {
      const authHeaders = await getAuthBearerHeaders();
      const res = await fetch('/api/admin/videos/analyze', {
        method: 'POST',
        headers: {
          ...authHeaders,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          videoUrl: video.videoUrl,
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

      const data = (await res.json()) as {
        error?: string;
        detectedFeatures?: string;
        subjectMovement?: string;
        protectedVisualDetails?: string;
        compositionSummary?: string;
        recommendedAspectRatio?: ProductVideo['displayAspectRatio'];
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
      };

      if (!res.ok) {
        showToast(data.error || 'AI video identification failed.');
        return;
      }

      const topCandidate = data.candidates?.[0];
      const nextVideo: ProductVideo = {
        ...video,
        aiDetectedFeatures: data.detectedFeatures || video.aiDetectedFeatures,
        aiSuggestedProductId:
          data.suggestedProductId || topCandidate?.productId || null,
        aiConfidence: topCandidate?.confidence ?? video.aiConfidence,
        aiCandidates: data.candidates || video.aiCandidates,
        aiRecommendedAspectRatio:
          data.recommendedAspectRatio || video.aiRecommendedAspectRatio,
        aiMovementSummary: data.subjectMovement || video.aiMovementSummary,
        aiProtectedDetails:
          data.protectedVisualDetails || video.aiProtectedDetails,
        aiCompositionNotes:
          data.compositionSummary || video.aiCompositionNotes,
        autoCropFeasible:
          typeof data.autoCropFeasible === 'boolean'
            ? data.autoCropFeasible
            : video.autoCropFeasible,
        subjectFocusX: data.subjectFocusX ?? video.subjectFocusX ?? 50,
        subjectFocusY: data.subjectFocusY ?? video.subjectFocusY,
        cropZoom: data.recommendedZoom ?? video.cropZoom ?? 1,
        hasEmbeddedAttribution: Boolean(data.hasEmbeddedAttribution),
        approvalStatus:
          video.approvalStatus === 'approved' && video.productId
            ? 'approved'
            : 'pending_match',
      };

      await persistVideoUpdate(
        nextVideo,
        data.autoCropFeasible === false
          ? 'AI recommends manual framing review — opening Crop Editor.'
          : data.needsManualReview
            ? 'AI analysis complete — please confirm or select the product manually.'
            : `AI analysis complete (${nextVideo.aiRecommendedAspectRatio || '4:5'} recommended).`
      );

      if (openCropIfNeeded && data.autoCropFeasible === false) {
        setStudioVideo(nextVideo);
      }
    } catch {
      showToast('Could not connect to AI video analyzer.');
    } finally {
      setAnalyzingId(null);
    }
  };

  // Persist a newly uploaded or replaced video inside the 6-Slot Studio
  const handleSlotVideoCreatedOrReplaced = async (
    newVideo: ProductVideo,
    replacedVideo: ProductVideo | null,
    openCropEditor: boolean,
    toastMessage: string
  ) => {
    setSavingId(newVideo.id);
    try {
      await saveVideoAdmin(newVideo);
      if (replacedVideo) {
        const detachedOld: ProductVideo = {
          ...replacedVideo,
          studioSlot: null,
        };
        await saveVideoAdmin(detachedOld);
        setVideos((prev) => [
          newVideo,
          ...prev.map((v) => (v.id === replacedVideo.id ? detachedOld : v)),
        ]);
      } else {
        setVideos((prev) => [newVideo, ...prev]);
      }
      await refreshVideos();
      showToast(toastMessage);
      if (openCropEditor) {
        setStudioVideo(newVideo);
      }
    } catch {
      showToast('Failed to save slot video to Firestore.');
    } finally {
      setSavingId(null);
    }
  };

  const handleAssignProduct = async (
    video: ProductVideo,
    newProductId: string | null,
    nextStatus?: VideoApprovalStatus
  ) => {
    const matchedProduct = newProductId ? productById.get(newProductId) : null;
    const status =
      nextStatus ||
      (newProductId ? video.approvalStatus : 'pending_match');
    const updated: ProductVideo = {
      ...video,
      productId: newProductId,
      posterUrl: video.posterUrl || matchedProduct?.imageUrl || '',
      approvalStatus: status,
      isHeroSelected: status === 'approved' ? video.isHeroSelected : false,
      heroOrder: status === 'approved' ? video.heroOrder : 0,
    };
    await persistVideoUpdate(
      updated,
      status === 'approved' && matchedProduct
        ? `Approved video for "${matchedProduct.name}".`
        : 'Updated video assignment.'
    );
  };

  // Remove ONLY the video record (NEVER deletes the linked product!)
  const handleRemoveVideo = async (video: ProductVideo) => {
    setSavingId(video.id);
    try {
      await deleteVideoAdmin(video.id);
      setVideos((prev) => prev.filter((v) => v.id !== video.id));
      await refreshVideos();
      showToast(
        `Removed "${video.originalFilename}" from video library. Linked product remains untouched.`
      );
    } catch {
      showToast('Could not remove video from Firestore.');
    } finally {
      setSavingId(null);
    }
  };

  // Toggle Hero Selection (max 3 slots)
  const handleToggleHero = async (video: ProductVideo) => {
    if (video.approvalStatus !== 'approved') {
      showToast('Only approved videos can be placed in the homepage hero.');
      return;
    }

    if (video.isHeroSelected) {
      const updated = { ...video, isHeroSelected: false, heroOrder: 0 };
      await persistVideoUpdate(updated, 'Removed video from Hero Slots.');
      return;
    }

    if (stats.heroSelected.length >= 3) {
      showToast(
        'All 3 Hero Video slots are full. Remove one Hero slot first to swap.'
      );
      return;
    }

    const nextOrder = stats.heroSelected.length + 1;
    const updated = { ...video, isHeroSelected: true, heroOrder: nextOrder };
    await persistVideoUpdate(
      updated,
      `Assigned to Homepage Hero Video Slot ${nextOrder}.`
    );
  };

  const handleReorderHero = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= stats.heroSelected.length) return;
    const list = [...stats.heroSelected];
    const [moved] = list.splice(index, 1);
    list.splice(targetIdx, 0, moved);

    for (let i = 0; i < list.length; i++) {
      const updated = { ...list[i], heroOrder: i + 1, isHeroSelected: true };
      await saveVideoAdmin(updated);
      setVideos((prev) =>
        prev.map((v) => (v.id === updated.id ? updated : v))
      );
    }
    await refreshVideos();
    showToast('Updated Hero Video order.');
  };

  const handlePublishHeroToHomepage = async () => {
    if (stats.heroSelected.length === 0) {
      showToast('Select at least 1 approved video for the homepage hero.');
      return;
    }
    setPublishingHero(true);
    try {
      const nextSlides = cmsDraft.heroSlides.map((slide, idx) => {
        if (idx < 3 && stats.heroSelected[idx]) {
          const heroVid = stats.heroSelected[idx];
          const prod = heroVid.productId
            ? productById.get(heroVid.productId)
            : null;
          return {
            ...slide,
            mediaType: 'video' as const,
            videoId: heroVid.id,
            videoUrl: heroVid.croppedVideoUrl || heroVid.videoUrl,
            imageUrl: prod?.imageUrl || heroVid.posterUrl || slide.imageUrl,
            subjectFocusY: heroVid.subjectFocusY ?? 46,
            bottomCropPercent: heroVid.bottomCropPercent ?? 0,
            destination: prod
              ? `category:${prod.category}`
              : slide.destination,
          };
        }
        if (idx < 3) {
          return {
            ...slide,
            videoId: undefined,
            videoUrl: '',
          };
        }
        return slide;
      });

      const nextConfig: StorefrontConfig = {
        ...cmsDraft,
        heroSlides: nextSlides,
      };
      await saveStorefrontConfigAdmin(nextConfig);
      onCmsDraftChange(nextConfig);
      await refreshConfig();
      showToast('Published Hero Videos live to the ANJALI JEWELS homepage!');
    } catch {
      showToast('Could not publish Hero Videos to storefront config.');
    } finally {
      setPublishingHero(false);
    }
  };

  // Open interactive Multi-Aspect Video Crop Editor
  const openStudio = (video: ProductVideo) => {
    setStudioVideo(video);
  };

  return (
    <div className="space-y-6">
      {/* 6-Slot AI Product Video Studio (4 Uploaded, 2 Open Slots Available) */}
      <SixSlotVideoStudio
        videos={videos}
        adminProducts={adminProducts}
        productById={productById}
        analyzingId={analyzingId}
        savingId={savingId}
        onRunAiIdentify={handleRunAiIdentify}
        onOpenCropEditor={openStudio}
        onAssignProduct={handleAssignProduct}
        onDeleteVideo={handleRemoveVideo}
        onSlotVideoCreatedOrReplaced={handleSlotVideoCreatedOrReplaced}
        onToast={showToast}
      />

      {/* Cloud Sync Banner if videos not yet persisted to Firestore */}
      {!cloudVideosSynced && (
        <div className="p-5 rounded-2xl bg-[#D9A69A]/60 border border-[#B89A62]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#34291F]">
              INITIALIZE CLOUD VIDEO LIBRARY
            </p>
            <p className="text-sm text-[#34291F]/85 mt-1">
              All {videos.length} verified product videos (with 3 open Hero
              Video slots ready for your new hero videos, 1 pending review, and
              1 duplicate flag) are ready. Sync them to Firestore so your
              approvals, crops, and hero assignments persist globally.
            </p>
          </div>
          <button
            type="button"
            disabled={syncingCloud}
            onClick={() => void handleSyncVideosToCloud()}
            className="inline-flex items-center gap-2 px-5 py-3 bg-[#34291F] text-[#F3E9D9] hover:bg-[#241C14] text-xs font-semibold tracking-[0.18em] uppercase rounded-[4px] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <CloudUpload className="w-4 h-4" />
            <span>
              {syncingCloud
                ? 'Syncing Videos...'
                : `Sync ${videos.length} Videos to Cloud`}
            </span>
          </button>
        </div>
      )}

      {/* Video Dashboard KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-[#F8F1E5] border border-[#B89A62]/50 rounded-xl p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#75685A]">
            Total Library
          </p>
          <p className="font-serif text-3xl font-semibold text-[#34291F] mt-1 tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="bg-[#F8F1E5] border border-[#B89A62]/50 rounded-xl p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#75685A]">
            Approved &amp; Live
          </p>
          <p className="font-serif text-3xl font-semibold text-[#34291F] mt-1 tabular-nums">
            {stats.approvedCount}
          </p>
        </div>
        <div className="bg-[#D9A69A]/45 border border-[#B89A62]/60 rounded-xl p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#34291F]">
            Pending Match
          </p>
          <p className="font-serif text-3xl font-semibold text-[#34291F] mt-1 tabular-nums">
            {stats.pendingCount}
          </p>
        </div>
        <div className="bg-[#F8F1E5] border border-[#B89A62]/50 rounded-xl p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#75685A]">
            Duplicate / Rejected
          </p>
          <p className="font-serif text-3xl font-semibold text-[#75685A] mt-1 tabular-nums">
            {stats.flaggedCount}
          </p>
        </div>
        <div className="bg-[#F8F1E5] border border-[#B89A62]/50 rounded-xl p-4 col-span-2 lg:col-span-1">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#75685A]">
            Hero Slots
          </p>
          <p className="font-serif text-3xl font-semibold text-[#34291F] mt-1 tabular-nums">
            {stats.heroSelected.length} / 3
          </p>
        </div>
      </div>

      {/* 3-Slot Homepage Hero Video Selector */}
      <section className="bg-[#F8F1E5] border border-[#B89A62]/55 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.24em] uppercase text-[#B89A62]">
              CINEMATIC HOMEPAGE SHOWCASE (6-SECOND SLIDES)
            </p>
            <h2 className="font-serif text-2xl font-semibold text-[#34291F]">
              3 Homepage Hero Video Slots
            </h2>
          </div>
          <button
            type="button"
            disabled={publishingHero || stats.heroSelected.length === 0}
            onClick={() => void handlePublishHeroToHomepage()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#34291F] hover:bg-[#241C14] disabled:opacity-50 text-[#F3E9D9] text-xs font-semibold tracking-[0.18em] uppercase rounded-[4px] cursor-pointer"
          >
            {publishingHero ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Check className="w-4 h-4 text-[#B89A62]" />
            )}
            <span>Publish 3 Hero Videos to Homepage</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[0, 1, 2].map((slotIdx) => {
            const heroVid = stats.heroSelected[slotIdx];
            const linkedProd = heroVid?.productId
              ? productById.get(heroVid.productId)
              : null;
            return (
              <div
                key={slotIdx}
                className="rounded-xl bg-[#F3E9D9] border border-[#B89A62]/50 overflow-hidden flex flex-col"
              >
                <div className="px-3 py-2 bg-[#DFD0BE] border-b border-[#B89A62]/40 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.18em] text-[#34291F]">
                  <span>Hero Slot {slotIdx + 1}</span>
                  {heroVid && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={slotIdx === 0}
                        onClick={() => void handleReorderHero(slotIdx, -1)}
                        aria-label="Move slot earlier"
                        className="p-0.5 disabled:opacity-30 hover:text-[#75685A] cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={slotIdx === stats.heroSelected.length - 1}
                        onClick={() => void handleReorderHero(slotIdx, 1)}
                        aria-label="Move slot later"
                        className="p-0.5 disabled:opacity-30 hover:text-[#75685A] cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                {heroVid ? (
                  <>
                    <div className="aspect-[16/10] bg-[#34291F] overflow-hidden">
                      <video
                        src={heroVid.croppedVideoUrl || heroVid.videoUrl}
                        poster={heroVid.posterUrl || linkedProd?.imageUrl}
                        muted
                        playsInline
                        preload="metadata"
                        style={{
                          objectPosition: `50% ${heroVid.subjectFocusY ?? 46}%`,
                        }}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-3 flex-1 flex flex-col justify-between gap-2 text-xs">
                      <div>
                        <p className="font-serif text-base font-semibold text-[#34291F] truncate">
                          {linkedProd?.name || heroVid.originalFilename}
                        </p>
                        <p className="text-[11px] text-[#75685A] tabular-nums">
                          {heroVid.duration}s · Focus {heroVid.subjectFocusY}%
                          {heroVid.bottomCropPercent > 0
                            ? ` · Cropped ${heroVid.bottomCropPercent}%`
                            : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleToggleHero(heroVid)}
                        className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#75685A] hover:text-[#34291F] text-left cursor-pointer"
                      >
                        Remove from Hero
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="flex-1 min-h-[140px] flex flex-col items-center justify-center p-4 text-center text-xs text-[#75685A]">
                    <Film className="w-5 h-5 text-[#B89A62] mb-1.5" />
                    <p>Empty Hero Slot</p>
                    <p className="text-[11px] mt-0.5">
                      Click &ldquo;Set as Hero&rdquo; on any approved video
                      below
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Batch Video Upload (Up to 15 Videos / Session) */}
      <section className="bg-[#F8F1E5] border border-[#B89A62]/55 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.24em] uppercase text-[#B89A62]">
              BATCH VIDEO INGESTION · SHA-256 DUPLICATE PROTECTION
            </p>
            <h2 className="font-serif text-2xl font-semibold text-[#34291F]">
              Upload Product Videos (Up to 15 per Session)
            </h2>
          </div>
          <div className="flex items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
              multiple
              onChange={handleFileSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#34291F] text-[#34291F] hover:bg-[#34291F] hover:text-[#F3E9D9] text-xs font-semibold tracking-[0.16em] uppercase rounded-[4px] cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Select Videos</span>
            </button>
            {uploadQueue.some((i) => i.status === 'queued') && (
              <button
                type="button"
                disabled={uploadingBatch}
                onClick={() => void handleRunBatchUpload(false)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#34291F] text-[#F3E9D9] hover:bg-[#241C14] disabled:opacity-50 text-xs font-semibold tracking-[0.16em] uppercase rounded-[4px] cursor-pointer"
              >
                {uploadingBatch ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CloudUpload className="w-4 h-4" />
                )}
                <span>Upload Batch</span>
              </button>
            )}
            {uploadQueue.some((i) => i.status === 'error') && (
              <button
                type="button"
                disabled={uploadingBatch}
                onClick={() => void handleRunBatchUpload(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-[#D9A69A] text-[#34291F] text-xs font-semibold uppercase rounded-[4px] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Failed</span>
              </button>
            )}
          </div>
        </div>

        <p className="text-xs text-[#75685A]">
          Newly uploaded MP4, MOV, or WebM videos are automatically fingerprinted
          for duplicates, probed for aspect ratio &amp; duration, and held in{' '}
          <strong className="text-[#34291F]">PENDING PRODUCT MATCH</strong>{' '}
          until AI identification and owner approval.
        </p>

        {uploadQueue.length > 0 && (
          <div className="divide-y divide-[#B89A62]/25 rounded-xl bg-[#F3E9D9] border border-[#B89A62]/45 overflow-hidden">
            {uploadQueue.map((item) => (
              <div
                key={item.localId}
                className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[#34291F] truncate">
                    {item.file.name}
                  </p>
                  <p className="text-[11px] text-[#75685A]">
                    {(item.file.size / (1024 * 1024)).toFixed(2)} MB
                    {item.message ? ` · ${item.message}` : ''}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-[4px] text-[10px] font-semibold uppercase tracking-[0.14em] shrink-0 ${
                    item.status === 'done'
                      ? 'bg-[#34291F] text-[#F3E9D9]'
                      : item.status === 'duplicate' || item.status === 'error'
                        ? 'bg-[#D9A69A] text-[#34291F]'
                        : 'bg-[#DFD0BE] text-[#34291F]'
                  }`}
                >
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Filter Bar & Full Video Management Library */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 bg-[#F8F1E5] border border-[#B89A62]/45 p-1 rounded-lg">
            {(
              [
                { id: 'all', label: `All (${stats.total})` },
                { id: 'approved', label: `Approved (${stats.approvedCount})` },
                {
                  id: 'pending_match',
                  label: `Pending Match (${stats.pendingCount})`,
                },
                {
                  id: 'flagged',
                  label: `Duplicates / Rejected (${stats.flaggedCount})`,
                },
              ] as const
            ).map((tabItem) => (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => setFilter(tabItem.id)}
                className={`px-3 py-1.5 rounded text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer transition-colors ${
                  filter === tabItem.id
                    ? 'bg-[#34291F] text-[#F3E9D9]'
                    : 'text-[#34291F] hover:bg-[#F3E9D9]'
                }`}
              >
                {tabItem.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadVideos()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#75685A] hover:text-[#34291F] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Library</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredVideos.map((vid) => {
            const linkedProduct = vid.productId
              ? productById.get(vid.productId)
              : null;
            const suggestedProduct = vid.aiSuggestedProductId
              ? productById.get(vid.aiSuggestedProductId)
              : null;
            const isBusy = analyzingId === vid.id || savingId === vid.id;

            return (
              <article
                key={vid.id}
                className="bg-[#F8F1E5] border border-[#B89A62]/55 rounded-2xl overflow-hidden flex flex-col sm:flex-row shadow-xs"
              >
                {/* Video Preview Column */}
                <div className="sm:w-44 bg-[#34291F] relative shrink-0 flex flex-col justify-between">
                  <div className="aspect-[9/14] sm:aspect-auto sm:h-64 overflow-hidden">
                    <video
                      src={vid.croppedVideoUrl || vid.videoUrl}
                      poster={vid.posterUrl || linkedProduct?.imageUrl}
                      controls
                      muted
                      playsInline
                      preload="metadata"
                      style={{
                        objectPosition: `50% ${vid.subjectFocusY ?? 46}%`,
                      }}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="px-2.5 py-2 bg-[#34291F] text-[#F3E9D9] text-[10px] tracking-[0.12em] uppercase flex items-center justify-between tabular-nums">
                    <span>
                      {vid.width}×{vid.height} ({vid.aspectRatio})
                    </span>
                    <span>{vid.duration}s</span>
                  </div>
                </div>

                {/* Metadata, AI Identification & Controls Column */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3.5 min-w-0">
                  <div className="space-y-2.5">
                    {/* Top Status Badges */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-[4px] text-[10px] font-semibold uppercase tracking-[0.16em] ${
                          vid.approvalStatus === 'approved'
                            ? 'bg-[#34291F] text-[#F3E9D9]'
                            : vid.approvalStatus === 'pending_match'
                              ? 'bg-[#D9A69A] text-[#34291F]'
                              : 'bg-[#DFD0BE] text-[#75685A]'
                        }`}
                      >
                        {vid.approvalStatus === 'pending_match'
                          ? 'PENDING PRODUCT MATCH'
                          : vid.approvalStatus === 'duplicate_flagged'
                            ? 'DUPLICATE FLAGGED'
                            : vid.approvalStatus.toUpperCase()}
                      </span>

                      <div className="flex items-center gap-1.5">
                        {vid.isHeroSelected && (
                          <span className="px-2 py-0.5 rounded-[4px] bg-[#B89A62] text-[#34291F] text-[10px] font-semibold uppercase tracking-[0.12em]">
                            Hero #{vid.heroOrder}
                          </span>
                        )}
                        {vid.bottomCropPercent > 0 && (
                          <span className="px-2 py-0.5 rounded-[4px] bg-[#F3E9D9] border border-[#B89A62]/60 text-[#34291F] text-[10px] font-medium tabular-nums">
                            Crop {vid.bottomCropPercent}%
                          </span>
                        )}
                      </div>
                    </div>

                    <p
                      className="text-xs font-medium text-[#75685A] truncate"
                      title={vid.originalFilename}
                    >
                      {vid.originalFilename} · Hash {vid.fileHash.slice(0, 8)}
                    </p>

                    {/* Linked Product Card */}
                    {linkedProduct ? (
                      <div className="flex items-center gap-2.5 p-2 rounded-lg bg-[#D9A69A]/40 border border-[#B89A62]/45">
                        <img
                          src={linkedProduct.imageUrl}
                          alt={linkedProduct.name}
                          className="w-10 h-11 rounded object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-serif text-base font-semibold text-[#34291F] truncate">
                            {linkedProduct.name}
                          </p>
                          <p className="text-[11px] text-[#34291F]/75 truncate">
                            {linkedProduct.code} · {linkedProduct.category}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="p-2.5 rounded-lg bg-[#F3E9D9] border border-dashed border-[#B89A62]/70 text-xs text-[#75685A]">
                        Not linked to a live product — strictly hidden from
                        storefront.
                      </div>
                    )}

                    {/* AI Detected Features & Candidate Suggestions */}
                    {vid.aiDetectedFeatures && (
                      <p className="text-xs text-[#34291F]/85 leading-relaxed line-clamp-3">
                        <strong className="text-[#34291F]">AI Notes:</strong>{' '}
                        {vid.aiDetectedFeatures}
                      </p>
                    )}

                    {vid.hasEmbeddedAttribution && (
                      <div className="flex items-start gap-1.5 text-[11px] text-[#34291F] bg-[#D9A69A]/35 px-2.5 py-1.5 rounded">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>
                          Edge attribution mark noted — do not crop to conceal
                          third-party marks.
                        </span>
                      </div>
                    )}

                    {vid.approvalStatus === 'pending_match' &&
                      vid.aiCandidates &&
                      vid.aiCandidates.length > 0 && (
                        <div className="space-y-1">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#75685A]">
                            AI Suggested Candidates (Owner Approval Required):
                          </p>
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
                                    void handleAssignProduct(
                                      vid,
                                      p.id,
                                      'approved'
                                    )
                                  }
                                  className="px-2.5 py-1 rounded bg-[#F3E9D9] hover:bg-[#34291F] hover:text-[#F3E9D9] border border-[#B89A62]/60 text-[11px] font-medium text-[#34291F] transition-colors cursor-pointer"
                                >
                                  Approve: {p.name} (
                                  {Math.round(cand.confidence * 100)}%)
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                    {/* Manual Product Reassignment Dropdown */}
                    <div className="space-y-1">
                      <label className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#75685A]">
                        Assigned Product (Manual Override)
                      </label>
                      <select
                        value={vid.productId || ''}
                        disabled={isBusy}
                        onChange={(e) =>
                          void handleAssignProduct(
                            vid,
                            e.target.value || null,
                            e.target.value ? vid.approvalStatus : 'pending_match'
                          )
                        }
                        className="w-full px-2.5 py-2 rounded-md bg-[#F3E9D9] border border-[#B89A62]/55 text-xs text-[#34291F]"
                      >
                        <option value="">— Unassigned (Hidden) —</option>
                        {adminProducts.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.code} — {p.name} ({p.category})
                          </option>
                        ))}
                      </select>
                      {suggestedProduct && !vid.productId && (
                        <p className="text-[11px] text-[#75685A]">
                          Top AI suggestion: {suggestedProduct.name} (
                          {Math.round((vid.aiConfidence || 0) * 100)}%)
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons Row */}
                  <div className="pt-2.5 border-t border-[#B89A62]/30 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleRunAiIdentify(vid)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] bg-[#F3E9D9] hover:bg-[#DFD0BE] border border-[#B89A62]/60 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#34291F] cursor-pointer disabled:opacity-50"
                    >
                      {analyzingId === vid.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-[#B89A62]" />
                      )}
                      <span>AI Identify</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openStudio(vid)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] bg-[#F3E9D9] hover:bg-[#DFD0BE] border border-[#B89A62]/60 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#34291F] cursor-pointer"
                    >
                      <Crop className="w-3.5 h-3.5 text-[#B89A62]" />
                      <span>Frame / Crop</span>
                    </button>

                    {vid.approvalStatus !== 'approved' ? (
                      <button
                        type="button"
                        disabled={isBusy || !vid.productId}
                        title={
                          !vid.productId
                            ? 'Select a product first to approve'
                            : 'Approve and publish to product page'
                        }
                        onClick={() =>
                          void handleAssignProduct(
                            vid,
                            vid.productId,
                            'approved'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[4px] bg-[#34291F] hover:bg-[#241C14] disabled:opacity-40 text-[#F3E9D9] text-[11px] font-semibold uppercase tracking-[0.12em] cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleHero(vid)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[4px] text-[11px] font-semibold uppercase tracking-[0.12em] cursor-pointer ${
                          vid.isHeroSelected
                            ? 'bg-[#B89A62] text-[#34291F]'
                            : 'bg-[#34291F] text-[#F3E9D9] hover:bg-[#241C14]'
                        }`}
                      >
                        <Film className="w-3.5 h-3.5" />
                        <span>
                          {vid.isHeroSelected ? 'Hero Active' : 'Set as Hero'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleRemoveVideo(vid)}
                      title="Remove video only (product remains intact)"
                      className="ml-auto inline-flex items-center gap-1 px-2 py-1.5 rounded-[4px] text-[11px] text-[#75685A] hover:text-[#34291F] hover:bg-[#D9A69A]/40 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Smart AI & Manual Video Crop Editor Modal */}
      {studioVideo && (
        <VideoCropEditorModal
          video={studioVideo}
          linkedProduct={
            studioVideo.productId
              ? productById.get(studioVideo.productId) || null
              : null
          }
          onClose={() => setStudioVideo(null)}
          onSaved={persistVideoUpdate}
          onError={showToast}
        />
      )}
    </div>
  );
};
