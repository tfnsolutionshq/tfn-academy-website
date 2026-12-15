import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ApiVideo } from '@/core/api';
import { useVideosQuery } from '@/hooks/queries/useVideosQuery';
import { Icon } from '@/shared/components/ui/Icon';
import { SectionError, Skeleton } from '@/shared/components/ui/Loading';
import { useSite } from '@/shared/context/SiteContext';

interface VideoCategoryGroup {
  key: string;
  name: string;
  icon: string;
  videos: ApiVideo[];
}

function inferCategoryIcon(categoryName: string, videos: ApiVideo[]): string {
  const explicit = videos.find((v) => v.icon && v.icon.trim())?.icon?.trim();
  if (explicit) return explicit;

  const sample = `${categoryName} ${videos[0]?.title ?? ''}`.toLowerCase();
  if (/hub|space|tour|office|room|co-?work/.test(sample)) return 'map-pin';
  if (/student|story|stories|highlight|testimonial|graduate|alumni/.test(sample)) return 'quote';
  if (/tutorial|lesson|guide|walkthrough|demo/.test(sample)) return 'clapperboard';
  if (/train|class|session|cohort|bootcamp|workshop/.test(sample)) return 'users';
  if (/event|pitch|showcase/.test(sample)) return 'presentation';
  return 'film';
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const padSecs = String(secs).padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${padSecs}`;
  }
  return `${mins}:${padSecs}`;
}

function getEmbedUrl(url: string): string | null {
  const clean = url.trim();
  const ytMatch = clean.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/,
  );
  if (ytMatch) {
    return `https://www.youtube.com/embed/${ytMatch[1]}?rel=0`;
  }
  const vimeoMatch = clean.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  }
  return null;
}

function withPreviewFragment(url: string, hasPoster: boolean): string {
  if (!url || hasPoster || url.includes('#')) return url;
  return `${url}#t=0.1`;
}

export function HomeVideoShowcase() {
  const { features } = useSite();
  const {
    data: videosPage,
    isLoading,
    isError,
    refetch,
  } = useVideosQuery({ per_page: 100 });

  const categories = useMemo<VideoCategoryGroup[]>(() => {
    const items = videosPage?.data ?? [];
    if (items.length === 0) return [];

    const grouped = new Map<string, { name: string; videos: ApiVideo[] }>();
    for (const item of items) {
      if (!item.video_url) continue;
      const displayName = (item.category || 'Highlights').replace(/\s+/g, ' ').trim() || 'Highlights';
      const key = displayName.toLowerCase();
      const existing = grouped.get(key);
      if (existing) {
        existing.videos.push(item);
      } else {
        grouped.set(key, { name: displayName, videos: [item] });
      }
    }

    return Array.from(grouped.entries()).map(([key, group]) => ({
      key,
      name: group.name,
      icon: inferCategoryIcon(group.name, group.videos),
      videos: group.videos,
    }));
  }, [videosPage?.data]);

  const [selectedCatKey, setSelectedCatKey] = useState<string>('');
  const [videoIndexByCat, setVideoIndexByCat] = useState<Record<string, number>>({});

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const scrubRef = useRef<HTMLDivElement | null>(null);
  const autoPlayNextRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [hasVideoError, setHasVideoError] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const activeCategory = useMemo<VideoCategoryGroup | null>(() => {
    if (categories.length === 0) return null;
    return categories.find((c) => c.key === selectedCatKey) ?? categories[0];
  }, [categories, selectedCatKey]);

  const totalInCat = activeCategory?.videos.length ?? 0;
  const rawIdx = activeCategory ? videoIndexByCat[activeCategory.key] ?? 0 : 0;
  const activeIdx = totalInCat > 0 ? Math.min(Math.max(0, rawIdx), totalInCat - 1) : 0;
  const activeVideo = activeCategory?.videos[activeIdx] ?? null;
  const embedUrl = activeVideo ? getEmbedUrl(activeVideo.video_url) : null;

  // Reset playback metrics whenever the active video changes
  useEffect(() => {
    setIsPlaying(false);
    setIsBuffering(false);
    setHasVideoError(false);
    setCurrentTime(0);
    setDuration(0);

    const el = videoRef.current;
    if (!el || embedUrl) {
      autoPlayNextRef.current = false;
      return;
    }

    if (autoPlayNextRef.current) {
      autoPlayNextRef.current = false;
      const playPromise = el.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          setIsPlaying(false);
        });
      }
    }
  }, [activeVideo?.id, embedUrl]);

  const selectCategory = useCallback((catKey: string) => {
    autoPlayNextRef.current = false;
    const el = videoRef.current;
    if (el && !el.paused) {
      el.pause();
    }
    setSelectedCatKey(catKey);
  }, []);

  const goToVideoInCategory = useCallback(
    (nextIndex: number, keepPlaying = false) => {
      if (!activeCategory) return;
      const count = activeCategory.videos.length;
      if (count === 0) return;
      const clamped = Math.min(Math.max(0, nextIndex), count - 1);
      if (clamped === activeIdx) return;

      const wasPlaying = keepPlaying || Boolean(videoRef.current && !videoRef.current.paused);
      autoPlayNextRef.current = wasPlaying;
      setVideoIndexByCat((prev) => ({
        ...prev,
        [activeCategory.key]: clamped,
      }));
    },
    [activeCategory, activeIdx],
  );

  const togglePlay = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused || el.ended) {
      if (el.ended) {
        el.currentTime = 0;
      }
      const p = el.play();
      if (p !== undefined) {
        p.catch(() => setIsPlaying(false));
      }
    } else {
      el.pause();
    }
  }, []);

  const toggleMute = useCallback(() => {
    const el = videoRef.current;
    setIsMuted((prev) => {
      const next = !prev;
      if (el) el.muted = next;
      return next;
    });
  }, []);

  const toggleFullscreen = useCallback(() => {
    const target = stageRef.current ?? videoRef.current;
    if (!target) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else if (target.requestFullscreen) {
      void target.requestFullscreen().catch(() => {});
    }
  }, []);

  const seekToClientX = useCallback(
    (clientX: number) => {
      const bar = scrubRef.current;
      const el = videoRef.current;
      if (!bar || !el || !duration || duration <= 0) return;
      const rect = bar.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      const nextTime = ratio * duration;
      el.currentTime = nextTime;
      setCurrentTime(nextTime);
    },
    [duration],
  );

  const handleScrubPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!duration || duration <= 0) return;
      e.preventDefault();
      const bar = e.currentTarget;
      bar.setPointerCapture(e.pointerId);
      seekToClientX(e.clientX);

      const handleMove = (ev: PointerEvent) => {
        seekToClientX(ev.clientX);
      };
      const handleUp = (ev: PointerEvent) => {
        if (bar.hasPointerCapture(ev.pointerId)) {
          bar.releasePointerCapture(ev.pointerId);
        }
        bar.removeEventListener('pointermove', handleMove);
        bar.removeEventListener('pointerup', handleUp);
        bar.removeEventListener('pointercancel', handleUp);
      };

      bar.addEventListener('pointermove', handleMove);
      bar.addEventListener('pointerup', handleUp);
      bar.addEventListener('pointercancel', handleUp);
    },
    [duration, seekToClientX],
  );

  const handleScrubKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const el = videoRef.current;
      if (!el || !duration) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        const t = Math.min(duration, el.currentTime + 5);
        el.currentTime = t;
        setCurrentTime(t);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const t = Math.max(0, el.currentTime - 5);
        el.currentTime = t;
        setCurrentTime(t);
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        togglePlay();
      }
    },
    [duration, togglePlay],
  );

  const handleVideoEnded = useCallback(() => {
    setIsPlaying(false);
    if (duration > 0) {
      setCurrentTime(duration);
    }
    // Automatically advance to the next video in the same category when multiple exist
    if (activeCategory && activeIdx < activeCategory.videos.length - 1) {
      goToVideoInCategory(activeIdx + 1, true);
    }
  }, [activeCategory, activeIdx, duration, goToVideoInCategory]);

  const progressPct =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  if (isLoading && !videosPage) {
    return (
      <div className="vgrid" id="vwrap">
        <div className="vstage-col">
          <div className="vplayer">
            <Skeleton width="100%" height="100%" radius="0" />
          </div>
          <Skeleton width="100%" height="64px" radius="var(--r-m)" />
        </div>
        <div className="vlist">
          {[0, 1, 2].map((idx) => (
            <Skeleton key={idx} width="100%" height="84px" radius="var(--r-m)" />
          ))}
        </div>
      </div>
    );
  }

  if (isError && !videosPage) {
    return (
      <SectionError
        title="Couldn’t load videos"
        message="We couldn’t fetch the video showcase right now."
        onRetry={() => void refetch()}
      />
    );
  }

  if (!activeCategory || !activeVideo) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '36px 24px' }}>
        <p className="muted" style={{ margin: 0 }}>
          Showcase videos will appear here soon.
        </p>
        {features.hub ? (
          <div style={{ marginTop: 14 }}>
            <Link className="tlink" to="/hub">
              Explore the TFN Hub <Icon name="arrow-right" />
            </Link>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="vgrid" id="vwrap">
      <div className="vstage-col">
        <div
          ref={stageRef}
          className={`vplayer ${isPlaying ? 'is-playing' : ''}`.trim()}
        >
          {embedUrl ? (
            <iframe
              key={activeVideo.id}
              src={embedUrl}
              title={activeVideo.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
            />
          ) : (
            <>
              <video
                key={activeVideo.id}
                ref={videoRef}
                src={withPreviewFragment(
                  activeVideo.video_url,
                  Boolean(activeVideo.thumbnail_url),
                )}
                poster={activeVideo.thumbnail_url || undefined}
                playsInline
                preload="metadata"
                muted={isMuted}
                onClick={togglePlay}
                onLoadedMetadata={(e) => {
                  const d = e.currentTarget.duration;
                  if (Number.isFinite(d) && d > 0) {
                    setDuration(d);
                  }
                }}
                onDurationChange={(e) => {
                  const d = e.currentTarget.duration;
                  if (Number.isFinite(d) && d > 0) {
                    setDuration(d);
                  }
                }}
                onTimeUpdate={(e) => {
                  setCurrentTime(e.currentTarget.currentTime);
                }}
                onPlay={() => {
                  setIsPlaying(true);
                  setHasVideoError(false);
                }}
                onPause={() => setIsPlaying(false)}
                onWaiting={() => setIsBuffering(true)}
                onCanPlay={() => setIsBuffering(false)}
                onPlaying={() => setIsBuffering(false)}
                onEnded={handleVideoEnded}
                onError={() => {
                  setIsPlaying(false);
                  setIsBuffering(false);
                  setHasVideoError(true);
                }}
              />

              <div className="vtop">
                <span className="vbadge">
                  <Icon name={activeCategory.icon} />
                  <span>{activeCategory.name}</span>
                  <span className="vbadge-sep" aria-hidden="true">
                    •
                  </span>
                  <span>
                    {activeIdx + 1} of {totalInCat}
                  </span>
                </span>

                <div className="vactions">
                  <button
                    type="button"
                    className="vctrl-btn"
                    onClick={toggleMute}
                    aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                    title={isMuted ? 'Unmute' : 'Mute'}
                  >
                    <Icon name={isMuted ? 'volume-x' : 'volume-2'} />
                  </button>
                  <button
                    type="button"
                    className="vctrl-btn"
                    onClick={toggleFullscreen}
                    aria-label="Toggle fullscreen"
                    title="Fullscreen"
                  >
                    <Icon name="maximize-2" />
                  </button>
                </div>
              </div>

              {!isPlaying && !hasVideoError ? (
                <button
                  type="button"
                  className="play"
                  onClick={togglePlay}
                  aria-label={`Play ${activeVideo.title}`}
                >
                  <Icon name="play" />
                </button>
              ) : null}

              {hasVideoError ? (
                <div
                  className="vov"
                  style={{ justifyContent: 'center', background: 'rgba(11, 23, 55, 0.88)' }}
                >
                  <p style={{ margin: '0 0 10px', fontWeight: 600 }}>
                    Couldn’t play this video right now.
                  </p>
                  <button
                    type="button"
                    className="btn btn-sm btn-line-w"
                    onClick={() => {
                      setHasVideoError(false);
                      videoRef.current?.load();
                    }}
                  >
                    Try again
                  </button>
                </div>
              ) : (
                <div className="vov" onClick={togglePlay}>
                  <div className="vt">
                    <b>{activeVideo.title}</b>
                    {activeVideo.description ? <span>{activeVideo.description}</span> : null}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Cute video length progress bar & in-category pagination dock */}
        <div className="vdock" aria-label={`${activeCategory.name} video controls`}>
          {!embedUrl ? (
            <div className="vdock-progress-row">
              <button
                type="button"
                className="vdock-play"
                onClick={togglePlay}
                aria-label={isPlaying ? 'Pause video' : 'Play video'}
                title={isPlaying ? 'Pause' : 'Play'}
              >
                <Icon name={isPlaying ? 'pause' : 'play'} />
              </button>

              <div
                ref={scrubRef}
                className={`vscrub ${isBuffering ? 'is-buffering' : ''}`.trim()}
                role="slider"
                tabIndex={0}
                aria-label="Video playback progress"
                aria-valuemin={0}
                aria-valuemax={Math.round(duration) || 100}
                aria-valuenow={Math.round(currentTime)}
                aria-valuetext={`${formatDuration(currentTime)} of ${formatDuration(duration)}`}
                onPointerDown={handleScrubPointerDown}
                onKeyDown={handleScrubKeyDown}
              >
                <div className="vscrub-track">
                  <div
                    className="vscrub-fill"
                    style={{ width: `${progressPct}%` }}
                  />
                  <span
                    className="vscrub-thumb"
                    style={{ left: `${progressPct}%` }}
                  />
                </div>
              </div>

              <span className="vtime" aria-live="off">
                {formatDuration(currentTime)}
                <span className="vtime-sep">/</span>
                {duration > 0 ? formatDuration(duration) : '--:--'}
              </span>
            </div>
          ) : null}

          <div className="vdock-nav-row">
            <div className="vdock-cat-meta">
              <div
                className="vreels"
                role="tablist"
                aria-label={`Videos in ${activeCategory.name}`}
              >
                {activeCategory.videos.map((v, idx) => {
                  const isCurrent = idx === activeIdx;
                  const fillWidth =
                    idx < activeIdx
                      ? 100
                      : isCurrent
                        ? embedUrl
                          ? 100
                          : progressPct
                        : 0;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      role="tab"
                      aria-selected={isCurrent}
                      aria-label={`Video ${idx + 1}: ${v.title}`}
                      title={`${idx + 1}. ${v.title}`}
                      className={`vreel-seg ${isCurrent ? 'on' : idx < activeIdx ? 'done' : ''}`.trim()}
                      onClick={() => goToVideoInCategory(idx)}
                    >
                      <span
                        className="vreel-fill"
                        style={{ width: `${fillWidth}%` }}
                      />
                    </button>
                  );
                })}
              </div>

              <span className="vdock-count">
                <b>
                  Video {activeIdx + 1} of {totalInCat}
                </b>{' '}
                <span>
                  in {activeCategory.name} ({totalInCat}{' '}
                  {totalInCat === 1 ? 'video' : 'videos'})
                </span>
              </span>
            </div>

            <div className="vdock-pager">
              <button
                type="button"
                className="iconbtn sm"
                disabled={activeIdx <= 0}
                aria-label="Previous video in category"
                title="Previous video"
                onClick={() => goToVideoInCategory(activeIdx - 1)}
                style={{
                  opacity: activeIdx <= 0 ? 0.38 : 1,
                  cursor: activeIdx <= 0 ? 'not-allowed' : 'pointer',
                }}
              >
                <Icon name="arrow-left" />
              </button>

              {totalInCat > 1 ? (
                <div className="vdock-pages">
                  {activeCategory.videos.map((v, idx) => {
                    const active = idx === activeIdx;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        className={`chip ${active ? 'on' : ''}`.trim()}
                        aria-current={active ? 'true' : undefined}
                        aria-label={`Switch to video ${idx + 1}: ${v.title}`}
                        title={v.title}
                        onClick={() => goToVideoInCategory(idx)}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              <button
                type="button"
                className="iconbtn sm"
                disabled={activeIdx >= totalInCat - 1}
                aria-label="Next video in category"
                title="Next video"
                onClick={() => goToVideoInCategory(activeIdx + 1)}
                style={{
                  opacity: activeIdx >= totalInCat - 1 ? 0.38 : 1,
                  cursor: activeIdx >= totalInCat - 1 ? 'not-allowed' : 'pointer',
                }}
              >
                <Icon name="arrow-right" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="vlist">
        {categories.map((cat) => {
          const isCatActive = cat.key === activeCategory.key;
          const catIdx = Math.min(
            Math.max(0, videoIndexByCat[cat.key] ?? 0),
            cat.videos.length - 1,
          );
          const previewVid = cat.videos[catIdx] ?? cat.videos[0];
          const subtitle =
            previewVid?.description?.trim() ||
            previewVid?.title ||
            `${cat.videos.length} ${cat.videos.length === 1 ? 'video' : 'videos'}`;

          return (
            <button
              key={cat.key}
              type="button"
              className={`vitem ${isCatActive ? 'on' : ''}`.trim()}
              onClick={() => selectCategory(cat.key)}
            >
              <span className="vi">
                <Icon name={cat.icon} />
              </span>
              <span className="vitem-body">
                <span className="vitem-head">
                  <b>{cat.name}</b>
                  <span className="vcount">
                    {cat.videos.length} {cat.videos.length === 1 ? 'video' : 'videos'}
                  </span>
                </span>
                <span className="s">
                  {cat.videos.length > 1 && previewVid
                    ? `${previewVid.title}${previewVid.description ? ` — ${previewVid.description}` : ''}`
                    : subtitle}
                </span>
                {cat.videos.length > 1 ? (
                  <span className="vitem-dots" aria-hidden="true">
                    {cat.videos.map((v, i) => (
                      <span
                        key={v.id}
                        className={`vitem-dot ${isCatActive && i === activeIdx ? 'on' : ''}`.trim()}
                      />
                    ))}
                  </span>
                ) : null}
              </span>
              <Icon name="chevron-right" />
            </button>
          );
        })}

        {features.hub ? (
          <Link className="tlink" to="/hub" style={{ alignSelf: 'flex-start', marginTop: 8 }}>
            Explore the TFN Hub <Icon name="arrow-right" />
          </Link>
        ) : null}
      </div>
    </div>
  );
}
