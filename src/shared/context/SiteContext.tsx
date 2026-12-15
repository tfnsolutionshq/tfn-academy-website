import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { ApiPublicFeatures, ApiPublicSettings } from '@/core/api';
import { usePublicSettingsQuery } from '@/hooks/queries/useSettingsQuery';
import {
  HUB_ADDRESS,
  PAY_WINDOW_MINUTES,
  WHATSAPP_SUPPORT_NUMBER,
} from '@/shared/constants/academyData';
import { useToast } from '@/shared/context/ToastContext';

function lum(hex: string) {
  const c = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function formatPhoneDisplay(phone: string): string {
  const clean = phone.trim();
  const match = clean.match(/^\+234(\d{3})(\d{3})(\d{4})$/);
  if (match) {
    return `+234 ${match[1]} ${match[2]} ${match[3]}`;
  }
  return clean;
}

function deriveMark(name: string): string {
  const firstWord = name.split(/\s+/)[0] || 'TFN';
  if (firstWord.length <= 4) return firstWord.toUpperCase();
  const initials = name
    .split(/\s+/)
    .map((w) => w[0] || '')
    .join('')
    .toUpperCase();
  return initials.slice(0, 3) || 'TFN';
}

function buildDynamicFaviconDataUri(mark: string, primaryHex: string, secondaryHex: string): string {
  const pc = /^#[0-9a-f]{6}$/i.test(primaryHex) ? primaryHex : '#1F4FE0';
  const sc = /^#[0-9a-f]{6}$/i.test(secondaryHex) ? secondaryHex : '#FF7A1A';
  const safeMark = (mark || 'TFN').replace(/[<>&"']/g, '');
  const fontSize = safeMark.length > 3 ? 17 : 21;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><defs><clipPath id='c'><rect width='64' height='64' rx='16'/></clipPath></defs><g clip-path='url(#c)'><rect width='64' height='64' fill='${pc}'/><circle cx='56' cy='56' r='18' fill='${sc}'/></g><text x='32' y='39' text-anchor='middle' fill='#ffffff' font-family='system-ui,sans-serif' font-weight='800' font-size='${fontSize}'>${safeMark}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export interface ApplyPreset {
  type?: 'paid' | 'scholarship';
  schol?: string;
  t?: string;
  key: number;
}

export interface ContactPreset {
  topic?: string;
  msg?: string;
  key: number;
}

export interface ConsultPreset {
  talentId: string;
  key: number;
}

const DEFAULT_FEATURES: ApiPublicFeatures = {
  hub: true,
  corporate: true,
  kids: true,
  talent: true,
  careers: true,
};

interface SiteContextValue {
  review: boolean;
  setReview: (val: boolean) => void;
  toggleReview: () => void;
  panel: 'review' | 'profile' | null;
  setPanel: (panel: 'review' | 'profile' | null) => void;
  profId: string | null;
  openTalentProfile: (id: string) => void;
  highlightOdId: string | null;
  openOd: (id: string) => void;
  brand: string;
  accent: string;
  applyColor: (key: 'brand' | 'accent', hex: string, persist?: boolean) => boolean;
  resetColors: () => void;
  photos: Record<string, string>;
  resetPhotos: () => void;
  videos: Record<string, string>;
  vid: string;
  setVid: (id: string) => void;
  openDdId: string | null;
  setOpenDdId: (id: string | null) => void;
  applyPreset: ApplyPreset;
  startApplyNew: () => void;
  startApplyProg: (slug: string) => void;
  startApplySchol: (id: string) => void;
  hireNiche: string;
  setHireNiche: (niche: string) => void;
  consultPreset: ConsultPreset;
  triggerConsult: (talentId?: string) => void;
  verifyAutoNum: string;
  setVerifyAutoNum: (num: string) => void;
  contactPreset: ContactPreset;
  startCorpProposal: () => void;
  finderScrollKey: number;
  triggerFinderScroll: () => void;
  // Public settings from GET /settings/public
  publicSettings: ApiPublicSettings | null;
  isSettingsLoaded: boolean;
  isSettingsReady: boolean;
  siteName: string;
  siteMark: string;
  logoUrl: string | null;
  features: ApiPublicFeatures;
  contactEmail: string;
  contactPhone: string;
  contactPhoneDisplay: string;
  whatsappNumber: string;
  hubAddress: string;
  courseFeeLabel: string;
  courseFeeNaira: number | null;
  paymentWindowMinutes: number;
  scholarshipDecisionDays: number;
}

const SiteContext = createContext<SiteContextValue | null>(null);

export function SiteProvider({ children }: { children: ReactNode }) {
  const { showToast } = useToast();
  const {
    data: publicSettingsData,
    isSuccess: isSettingsLoaded,
    isError: isSettingsError,
  } = usePublicSettingsQuery();
  const publicSettings = publicSettingsData ?? null;
  const isSettingsReady = Boolean(publicSettings) || isSettingsLoaded || isSettingsError;

  const [review, setReview] = useState(false);
  const [panel, setPanel] = useState<'review' | 'profile' | null>(null);
  const [profId, setProfId] = useState<string | null>(null);
  const [highlightOdId, setHighlightOdId] = useState<string | null>(null);
  const [brand, setBrand] = useState('#1F4FE0');
  const [accent, setAccent] = useState('#FF7A1A');
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [videos] = useState<Record<string, string>>({});
  const [vid, setVid] = useState('hub');
  const [openDdId, setOpenDdId] = useState<string | null>(null);

  const [applyPreset, setApplyPreset] = useState<ApplyPreset>({ key: 0 });
  const [hireNiche, setHireNiche] = useState('all');
  const [consultPreset, setConsultPreset] = useState<ConsultPreset>({ talentId: '', key: 0 });
  const [verifyAutoNum, setVerifyAutoNum] = useState('');
  const [contactPreset, setContactPreset] = useState<ContactPreset>({ key: 0 });
  const [finderScrollKey, setFinderScrollKey] = useState(0);

  const applyColor = useCallback((key: 'brand' | 'accent', hex: string) => {
    const clean = (hex || '').trim();
    if (!/^#[0-9a-f]{6}$/i.test(clean)) return false;
    if (key === 'brand') setBrand(clean);
    else setAccent(clean);

    const L = lum(clean);
    const cw = 1.05 / (L + 0.05);
    const cb = (L + 0.05) / (lum('#0B1230') + 0.05);
    const r = document.documentElement.style;
    r.setProperty('--' + key, clean);
    r.setProperty(key === 'brand' ? '--on-brand' : '--on-accent', cw >= cb ? '#FFFFFF' : '#0B1230');
    return true;
  }, []);

  const resetColors = useCallback(() => {
    const r = document.documentElement.style;
    ['--brand', '--accent', '--on-brand', '--on-accent'].forEach((k) => r.removeProperty(k));
    setBrand('#1F4FE0');
    setAccent('#FF7A1A');
    showToast('Default colours restored');
  }, [showToast]);

  // Clear any legacy localStorage colour overrides and sync branding colours + favicon from GET /settings/public
  useEffect(() => {
    try {
      window.localStorage.removeItem('tfn-brand');
      window.localStorage.removeItem('tfn-accent');
    } catch {
      // ignore
    }
  }, []);

  useLayoutEffect(() => {
    const primary = publicSettings?.branding?.primary_color;
    const secondary = publicSettings?.branding?.secondary_color;
    if (primary) applyColor('brand', primary);
    if (secondary) applyColor('accent', secondary);
  }, [applyColor, publicSettings?.branding?.primary_color, publicSettings?.branding?.secondary_color]);

  useLayoutEffect(() => {
    if (!publicSettings) return;
    const link = document.querySelector<HTMLLinkElement>("link[rel*='icon']");
    if (!link) return;
    const logo = publicSettings.branding?.logo_url;
    if (logo) {
      link.href = logo;
    } else {
      const rawName = (publicSettings.profile?.name || 'TFN Academy').replace(/\s+/g, ' ').trim();
      const mk = deriveMark(rawName);
      link.href = buildDynamicFaviconDataUri(
        mk,
        publicSettings.branding?.primary_color || '#1F4FE0',
        publicSettings.branding?.secondary_color || '#FF7A1A',
      );
    }
  }, [publicSettings]);

  useEffect(() => {
    document.body.classList.toggle('review', review);
  }, [review]);

  const toggleReview = useCallback(() => {
    setReview((prev) => !prev);
  }, []);

  const openTalentProfile = useCallback((id: string) => {
    setProfId(id);
    setPanel('profile');
  }, []);

  const openOd = useCallback((id: string) => {
    setHighlightOdId(id);
    setPanel('review');
  }, []);

  const resetPhotos = useCallback(() => {
    setPhotos({});
    try {
      window.localStorage.removeItem('tfn-photos');
    } catch {
      // ignore
    }
  }, []);

  const startApplyNew = useCallback(() => {
    setApplyPreset((prev) => ({ key: prev.key + 1 }));
  }, []);

  const startApplyProg = useCallback((slug: string) => {
    setApplyPreset((prev) => ({ type: 'paid', t: slug, key: prev.key + 1 }));
  }, []);

  const startApplySchol = useCallback((id: string) => {
    setApplyPreset((prev) => ({ type: 'scholarship', schol: id, key: prev.key + 1 }));
  }, []);

  const triggerConsult = useCallback((talentId = '') => {
    setPanel(null);
    setConsultPreset((prev) => ({ talentId, key: prev.key + 1 }));
  }, []);

  const startCorpProposal = useCallback(() => {
    setContactPreset((prev) => ({
      topic: 'Corporate training',
      msg: 'Organisation:\nIndustry:\nTeam size:\nTraining focus:\nPreferred format (on-site or online):',
      key: prev.key + 1,
    }));
  }, []);

  const triggerFinderScroll = useCallback(() => {
    setFinderScrollKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const onDocClick = (ev: MouseEvent) => {
      const target = ev.target as HTMLElement | null;
      if (openDdId && target && !target.closest('.dd')) {
        setOpenDdId(null);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        if (openDdId) {
          const id = openDdId;
          setOpenDdId(null);
          const btn = document.getElementById('dd-' + id);
          if (btn) btn.focus();
        } else if (panel) {
          setPanel(null);
        }
      }
    };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openDdId, panel]);

  const siteName = useMemo(() => {
    const raw = publicSettings?.profile?.name;
    if (!raw) return 'TFN Academy';
    const normalized = raw.replace(/\s+/g, ' ').trim();
    return normalized || 'TFN Academy';
  }, [publicSettings?.profile?.name]);

  const siteMark = useMemo(() => deriveMark(siteName), [siteName]);
  const logoUrl = publicSettings?.branding?.logo_url || null;

  const features = useMemo<ApiPublicFeatures>(() => {
    if (!publicSettings?.features) return DEFAULT_FEATURES;
    return {
      hub: Boolean(publicSettings.features.hub),
      corporate: Boolean(publicSettings.features.corporate),
      kids: Boolean(publicSettings.features.kids),
      talent: Boolean(publicSettings.features.talent),
      careers: Boolean(publicSettings.features.careers),
    };
  }, [publicSettings?.features]);

  const contactEmail = publicSettings?.contact_email || 'info@tfnacademy.ng';
  const contactPhone = publicSettings?.contact_phone || '+2347120033922';
  const contactPhoneDisplay = useMemo(() => formatPhoneDisplay(contactPhone), [contactPhone]);
  const whatsappNumber = (
    publicSettings?.whatsapp_support_number || WHATSAPP_SUPPORT_NUMBER
  ).replace(/\D/g, '');
  const hubAddress = publicSettings?.hub_address || HUB_ADDRESS;
  const courseFeeNaira =
    typeof publicSettings?.course_fee_kobo === 'number'
      ? Math.round(publicSettings.course_fee_kobo / 100)
      : null;
  const courseFeeLabel =
    publicSettings?.course_fee ||
    (courseFeeNaira !== null ? `NGN ${courseFeeNaira.toLocaleString('en-NG')}` : '');
  const paymentWindowMinutes =
    publicSettings?.payment_window_minutes || PAY_WINDOW_MINUTES;
  const scholarshipDecisionDays =
    publicSettings?.scholarship_decision_working_days || 5;

  const value = useMemo(
    () => ({
      review,
      setReview,
      toggleReview,
      panel,
      setPanel,
      profId,
      openTalentProfile,
      highlightOdId,
      openOd,
      brand,
      accent,
      applyColor,
      resetColors,
      photos,
      resetPhotos,
      videos,
      vid,
      setVid,
      openDdId,
      setOpenDdId,
      applyPreset,
      startApplyNew,
      startApplyProg,
      startApplySchol,
      hireNiche,
      setHireNiche,
      consultPreset,
      triggerConsult,
      verifyAutoNum,
      setVerifyAutoNum,
      contactPreset,
      startCorpProposal,
      finderScrollKey,
      triggerFinderScroll,
      publicSettings,
      isSettingsLoaded,
      isSettingsReady,
      siteName,
      siteMark,
      logoUrl,
      features,
      contactEmail,
      contactPhone,
      contactPhoneDisplay,
      whatsappNumber,
      hubAddress,
      courseFeeLabel,
      courseFeeNaira,
      paymentWindowMinutes,
      scholarshipDecisionDays,
    }),
    [
      review,
      toggleReview,
      panel,
      profId,
      openTalentProfile,
      highlightOdId,
      openOd,
      brand,
      accent,
      applyColor,
      resetColors,
      photos,
      resetPhotos,
      videos,
      vid,
      openDdId,
      applyPreset,
      startApplyNew,
      startApplyProg,
      startApplySchol,
      hireNiche,
      consultPreset,
      triggerConsult,
      verifyAutoNum,
      contactPreset,
      startCorpProposal,
      finderScrollKey,
      triggerFinderScroll,
      publicSettings,
      isSettingsLoaded,
      isSettingsReady,
      siteName,
      siteMark,
      logoUrl,
      features,
      contactEmail,
      contactPhone,
      contactPhoneDisplay,
      whatsappNumber,
      hubAddress,
      courseFeeLabel,
      courseFeeNaira,
      paymentWindowMinutes,
      scholarshipDecisionDays,
    ],
  );

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export function useSite(): SiteContextValue {
  const ctx = useContext(SiteContext);
  if (!ctx) {
    throw new Error('useSite must be used within a SiteProvider');
  }
  return ctx;
}
