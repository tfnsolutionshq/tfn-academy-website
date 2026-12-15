import { useEffect, useState, type CSSProperties } from 'react';
import { useSite } from '@/shared/context/SiteContext';

export interface SpinnerProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'brand' | 'accent' | 'white' | 'muted';
  className?: string;
  label?: string;
}

const SIZE_MAP: Record<NonNullable<SpinnerProps['size']>, { width: number; height: number; stroke: number }> = {
  xs: { width: 16, height: 16, stroke: 2.5 },
  sm: { width: 22, height: 22, stroke: 3 },
  md: { width: 36, height: 36, stroke: 3.5 },
  lg: { width: 48, height: 48, stroke: 4 },
  xl: { width: 64, height: 64, stroke: 4.5 },
};

const VARIANT_COLOR_MAP: Record<NonNullable<SpinnerProps['variant']>, string> = {
  brand: 'var(--brand)',
  accent: 'var(--accent)',
  white: '#ffffff',
  muted: 'var(--muted)',
};

/**
 * Clean inline SVG spinner for buttons, search inputs, and compact loading states.
 */
export function Spinner({
  size = 'md',
  variant = 'brand',
  className = '',
  label = 'Loading...',
}: SpinnerProps) {
  const { width, height, stroke } = SIZE_MAP[size];
  const color = VARIANT_COLOR_MAP[variant];

  return (
    <span
      role="status"
      aria-label={label}
      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
      className={className}
    >
      <svg
        width={width}
        height={height}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{
          animation: 'spin 0.85s linear infinite',
          transformOrigin: 'center',
        }}
      >
        <circle
          cx="12"
          cy="12"
          r="9.5"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeOpacity="0.18"
          style={{ color }}
        />
        <path
          d="M12 2.5C17.2467 2.5 21.5 6.75329 21.5 12"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          style={{ color }}
        />
      </svg>
      <span
        style={{
          position: 'absolute',
          width: 1,
          height: 1,
          padding: 0,
          margin: -1,
          overflow: 'hidden',
          clip: 'rect(0, 0, 0, 0)',
          whiteSpace: 'nowrap',
          border: 0,
        }}
      >
        {label}
      </span>
    </span>
  );
}

export interface PagePreloaderProps {
  fullScreen?: boolean;
  exiting?: boolean;
  message?: string;
  className?: string;
  brandName?: string;
  brandMark?: string;
  logoUrl?: string | null;
  /** When false, renders a clean neutral loader without default brand name/colors to avoid FOUC */
  brandReady?: boolean;
}

/**
 * Branded page preloader matching the live CMS visual identity.
 * While `brandReady` is false (awaiting `GET /settings/public`), displays a minimal neutral spinner
 * so default fallback colours or titles never flash before live settings arrive.
 */
export function PagePreloader({
  fullScreen = false,
  exiting = false,
  message = 'Learn. Build. Certify.',
  className = '',
  brandName = '',
  brandMark = '',
  logoUrl = null,
  brandReady = true,
}: PagePreloaderProps) {
  if (!brandReady || (!brandName && !logoUrl)) {
    return (
      <div
        className={`tfn-preloader ${fullScreen ? 'full-screen' : ''} ${exiting ? 'is-exiting' : ''} ${className}`.trim()}
        role="status"
        aria-live="polite"
        aria-label="Loading"
      >
        <div className="tfn-preloader-inner">
          <Spinner size="lg" variant="muted" label="Loading..." />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`tfn-preloader ${fullScreen ? 'full-screen' : ''} ${exiting ? 'is-exiting' : ''} ${className}`.trim()}
      role="status"
      aria-live="polite"
      aria-label={message || `Loading ${brandName}`}
    >
      <div className="tfn-preloader-glow" aria-hidden="true" />
      <div className="tfn-preloader-inner">
        <div className="tfn-preloader-badge" aria-hidden="true">
          <span className="tfn-preloader-ring" />
          {logoUrl ? (
            <img
              src={logoUrl}
              alt=""
              style={{ width: 44, height: 44, objectFit: 'contain', borderRadius: 10, zIndex: 2 }}
            />
          ) : (
            <span className="tfn-preloader-mark">{brandMark}</span>
          )}
        </div>

        <div className="tfn-preloader-wordmark">
          <span className="tfn-preloader-title">{brandName}</span>
          {message ? <span className="tfn-preloader-sub">{message}</span> : null}
        </div>

        <div className="tfn-preloader-track" aria-hidden="true">
          <div className="tfn-preloader-bar" />
        </div>
      </div>
    </div>
  );
}

export interface AppPreloaderProps {
  /** Minimum time (ms) to display the branded preloader on initial boot before fading out */
  minDurationMs?: number;
  message?: string;
}

/**
 * Initial full-screen boot preloader shown briefly while the app mounts,
 * fonts settle, and the page prepares to render.
 */
export function AppPreloader({
  minDurationMs = 420,
  message = 'Learn. Build. Certify.',
}: AppPreloaderProps) {
  const { siteName, siteMark, logoUrl, publicSettings, isSettingsReady } = useSite();
  const [hadInitialBrand] = useState(() => Boolean(publicSettings));
  const [exiting, setExiting] = useState(false);
  const [mounted, setMounted] = useState(true);

  useEffect(() => {
    if (!isSettingsReady) {
      const safetyTimer = setTimeout(() => {
        setExiting(true);
        setTimeout(() => setMounted(false), 380);
      }, 1800);
      return () => clearTimeout(safetyTimer);
    }

    // If cold cache (first-ever visit), dismiss immediately once settings arrive instead of flashing a second loader
    const delay = hadInitialBrand ? minDurationMs : 0;

    const exitTimer = setTimeout(() => {
      setExiting(true);
    }, delay);

    const unmountTimer = setTimeout(() => {
      setMounted(false);
    }, delay + 380);

    return () => {
      clearTimeout(exitTimer);
      clearTimeout(unmountTimer);
    };
  }, [hadInitialBrand, isSettingsReady, minDurationMs]);

  if (!mounted) return null;

  // On a cold uncached visit, keep a clean blank backdrop until settings resolve so neither a grey spinner nor old brand flashes
  if (!publicSettings && !isSettingsReady) {
    return (
      <div
        className={`tfn-preloader full-screen ${exiting ? 'is-exiting' : ''}`.trim()}
        role="status"
        aria-live="polite"
        aria-label="Loading"
      />
    );
  }

  return (
    <PagePreloader
      fullScreen
      exiting={exiting}
      message={message}
      brandName={siteName}
      brandMark={siteMark}
      logoUrl={logoUrl}
      brandReady={isSettingsReady}
    />
  );
}

export interface GlobalLoadingProps {
  fullScreen?: boolean;
  message?: string;
  className?: string;
}

/**
 * Central full-page or section loading view powered by the branded PagePreloader.
 */
export function GlobalLoading({
  fullScreen = false,
  message = 'Preparing your experience...',
  className = '',
}: GlobalLoadingProps) {
  const { siteName, siteMark, logoUrl, isSettingsReady } = useSite();
  return (
    <PagePreloader
      fullScreen={fullScreen}
      message={message}
      className={className}
      brandName={siteName}
      brandMark={siteMark}
      logoUrl={logoUrl}
      brandReady={isSettingsReady}
    />
  );
}

export interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  radius?: string | number;
  className?: string;
  style?: CSSProperties;
}

/**
 * Shimmering skeleton primitive component
 */
export function Skeleton({
  width = '100%',
  height = '1rem',
  radius,
  className = '',
  style,
}: SkeletonProps) {
  return (
    <span
      className={`skeleton ${className}`.trim()}
      style={{
        width: typeof width === 'number' ? `${width}px` : width,
        height: typeof height === 'number' ? `${height}px` : height,
        borderRadius:
          radius !== undefined ? (typeof radius === 'number' ? `${radius}px` : radius) : undefined,
        ...style,
      }}
      aria-hidden="true"
    />
  );
}

export interface SkeletonTextProps {
  lines?: number;
  gap?: number;
  lastLineWidth?: string;
  className?: string;
}

/**
 * Multi-line skeleton placeholder for paragraphs
 */
export function SkeletonText({
  lines = 3,
  gap = 10,
  lastLineWidth = '70%',
  className = '',
}: SkeletonTextProps) {
  return (
    <div style={{ display: 'grid', gap }} className={className} aria-hidden="true">
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          height="14px"
          width={i === lines - 1 ? lastLineWidth : '100%'}
          radius="6px"
        />
      ))}
    </div>
  );
}

/**
 * Skeleton placeholder for Programme Cards
 */
export function ProgrammeCardSkeleton() {
  return (
    <div
      className="pcard skeleton-card"
      style={{ border: '1.5px solid var(--line)', pointerEvents: 'none' }}
    >
      <div
        className="pcover"
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        <Skeleton width="48px" height="48px" radius="14px" />
      </div>
      <div className="pbody" style={{ display: 'grid', gap: '10px' }}>
        <Skeleton width="75%" height="22px" radius="6px" />
        <Skeleton width="95%" height="15px" radius="4px" />
        <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
          <Skeleton width="60px" height="22px" radius="999px" />
          <Skeleton width="75px" height="22px" radius="999px" />
        </div>
      </div>
    </div>
  );
}

/**
 * Skeleton placeholder for Blog Cards
 */
export function BlogCardSkeleton() {
  return (
    <div className="bcard" style={{ border: '1.5px solid var(--line)', pointerEvents: 'none' }}>
      <Skeleton height="190px" radius="16px" />
      <div className="bbody" style={{ display: 'grid', gap: '10px', padding: '16px 0' }}>
        <div style={{ display: 'flex', gap: '10px' }}>
          <Skeleton width="70px" height="20px" radius="999px" />
          <Skeleton width="60px" height="20px" radius="999px" />
        </div>
        <Skeleton width="90%" height="20px" radius="6px" />
        <Skeleton width="100%" height="14px" radius="4px" />
      </div>
    </div>
  );
}

/**
 * Skeleton placeholder for FAQ accordion rows
 */
export function FaqSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="faq" aria-hidden="true">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="qa"
          style={{ padding: '18px 20px', display: 'flex', justifyContent: 'space-between', gap: 16 }}
        >
          <Skeleton width={idx % 2 === 0 ? '72%' : '58%'} height="18px" radius="6px" />
          <Skeleton width="20px" height="20px" radius="6px" />
        </div>
      ))}
    </div>
  );
}

/**
 * Skeleton placeholder for Student Testimonial cards
 */
export function StoryCardSkeleton() {
  return (
    <div
      className="story"
      style={{ pointerEvents: 'none', display: 'grid', gap: 14, minWidth: 300 }}
      aria-hidden="true"
    >
      <Skeleton width="28px" height="28px" radius="8px" />
      <SkeletonText lines={3} lastLineWidth="65%" />
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4 }}>
        <Skeleton width="44px" height="44px" radius="50%" />
        <div style={{ display: 'grid', gap: 6, flex: 1 }}>
          <Skeleton width="55%" height="15px" radius="4px" />
          <Skeleton width="75%" height="12px" radius="4px" />
        </div>
      </div>
    </div>
  );
}

export interface SectionErrorProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  compact?: boolean;
}

/**
 * Clean, honest error state for API-driven sections when offline or an endpoint fails.
 */
export function SectionError({
  title = 'Unable to load content',
  message = 'Please check your internet connection and try again.',
  onRetry,
  compact = false,
}: SectionErrorProps) {
  return (
    <div
      className="empty"
      role="alert"
      style={
        compact
          ? { padding: '24px 20px', margin: 0 }
          : undefined
      }
    >
      <h3>{title}</h3>
      <p>{message}</p>
      {onRetry ? (
        <p style={{ marginTop: 16 }}>
          <button type="button" className="btn btn-line btn-sm" onClick={onRetry}>
            Try again
          </button>
        </p>
      ) : null}
    </div>
  );
}
