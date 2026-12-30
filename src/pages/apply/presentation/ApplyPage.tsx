import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import PaystackPop from '@paystack/inline-js';
import {
  EMAIL_REGEX,
  NG_PHONE_REGEX,
  STATES,
  WHATSAPP_LINK,
  WHATSAPP_WAITLIST_LINK,
  OPEN_TYPES,
  type ApplicationKind,
} from '@/shared/constants/academyData';
import type { PromoCode, Scholarship } from '@/shared/types/academy';
import { Icon } from '@/shared/components/ui/Icon';
import { CustomDropdown } from '@/shared/components/ui/Illustrations';
import { SectionError, Skeleton, Spinner } from '@/shared/components/ui/Loading';
import { MissingReferenceNotice, SupportContacts } from '@/shared/components/ui/SupportNotice';
import { useSite } from '@/shared/context/SiteContext';
import { useToast } from '@/shared/context/ToastContext';
import {
  mapApiDetailToTrack,
  mapApiSummaryToTrack,
  useInitiatePaymentMutation,
  useJoinWaitlistMutation,
  useMarkTransferMadeMutation,
  usePaymentStatusQuery,
  useProgrammeCategoriesQuery,
  useProgrammeDetailQuery,
  useProgrammesQuery,
  useScholarshipsQuery,
  useSubmitApplicationMutation,
  useValidatePromoMutation,
  useVerifyPaymentMutation,
} from '@/hooks/queries';
import { paymentService } from '@/services/payment.service';
import type {
  ApiApplicationPayload,
  ApiPaymentResponse,
  ApiPromoValidateResponse,
  TrainingEnvironment,
} from '@/core/api';

const ngn = (n: number) => 'NGN ' + n.toLocaleString('en-NG');
const fdate = (s: string) =>
  s
    ? new Date(s + 'T00:00').toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';
const pad2 = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

const covShort = (x: Scholarship) => x.pct + '%';
const covLong = (x: Scholarship) =>
  x.pct === 100 ? 'Full tuition (100%)' : `Partial (${x.pct}%)`;

function ageOf(dob: string): number | null {
  if (!dob) return null;
  const d = new Date(dob + 'T00:00');
  if (isNaN(d.getTime())) return null;
  const n = new Date();
  let a = n.getFullYear() - d.getFullYear();
  const m = n.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && n.getDate() < d.getDate())) a--;
  return a;
}

const esc = (s: unknown) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] || c,
  );

interface ActiveDiscount extends PromoCode {
  code: string;
}

interface PayState {
  method: '' | 'online' | 'transfer';
  deadline: number;
  state: 'idle' | 'waiting' | 'processing' | 'verifying' | 'expired';
  ref: string;
}

interface ApplyFormState {
  step: number;
  type: ApplicationKind;
  schol: string;
  t: string;
  start: string;
  name: string;
  gender: string;
  dob: string;
  guardian: string;
  gphone: string;
  email: string;
  phone: string;
  wa: string;
  state: string;
  address: string;
  edu: string;
  status: string;
  heard: string;
  env: TrainingEnvironment;
  motive: string;
  support: string;
  fin: string;
  cv: string;
  cvFile: File | null;
  consent: boolean;
  marketing: boolean;
  prev: boolean;
  disc: ActiveDiscount | null;
  pay: PayState;
}

const ENV_LABELS: Record<TrainingEnvironment, string> = {
  inperson: 'In-person, TFN Hub, Awka',
  remote: 'Remote learning',
};

interface AppliedRecord extends ApplyFormState {
  ref: string;
  paymentRef?: string;
  kind: ApplicationKind;
  method?: string;
  paidAt?: string;
  amount?: number;
  discount?: number;
  courseFeeNaira?: number;
  progShort?: string;
  progTools?: string;
  scholName?: string;
  scholPct?: number;
}

const freshApply = (): ApplyFormState => ({
  step: 1,
  type: OPEN_TYPES.paid ? 'paid' : 'waitlist',
  schol: '',
  t: '',
  start: '',
  name: '',
  gender: '',
  dob: '',
  guardian: '',
  gphone: '',
  email: '',
  phone: '',
  wa: '',
  state: '',
  address: '',
  edu: '',
  status: '',
  heard: '',
  env: 'inperson',
  motive: '',
  support: '',
  fin: '',
  cv: '',
  cvFile: null,
  consent: false,
  marketing: false,
  prev: true,
  disc: null,
  pay: { method: '', deadline: 0, state: 'idle', ref: '' },
});

function receiptHTML(
  a: AppliedRecord,
  opts: { siteName: string; hubAddress: string; decisionDays: number },
) {
  const paid = a.kind === 'paid';
  const feeNaira = a.courseFeeNaira || 0;
  const rows: Array<[string, string]> = [
    ...(a.ref ? ([['Reference', a.ref]] as Array<[string, string]>) : []),
    ['Date', a.paidAt || new Date().toLocaleString('en-GB')],
    ['Applicant', a.name],
    ['Email', a.email],
    ['Phone', a.phone],
    ['Programme', a.progShort || a.t],
    ...(a.start ? ([['Starting point', a.start]] as Array<[string, string]>) : []),
    ['Training', 'In-person, TFN Hub, Awka'],
    ...(paid
      ? ([
          ...(feeNaira ? ([['Course fee', ngn(feeNaira)]] as Array<[string, string]>) : []),
          ...(a.discount && a.disc
            ? ([['Discount (' + a.disc.code + ')', '-' + ngn(a.discount)]] as Array<
                [string, string]
              >)
            : []),
          ['Amount paid', ngn(a.amount || 0)],
          ['Payment method', a.method || ''],
          ['Status', 'Paid and confirmed'],
        ] as Array<[string, string]>)
      : ([
          ['Scholarship', a.scholName || a.schol],
          [
            'Coverage if awarded',
            a.scholPct !== undefined
              ? `${a.scholPct}%${feeNaira ? ` (${ngn(Math.round((feeNaira * a.scholPct) / 100))})` : ''}`
              : '',
          ],
          ['Status', 'Application received'],
        ] as Array<[string, string]>)),
  ];

  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${paid ? 'Payment receipt' : 'Application receipt'} ${esc(a.ref)}</title><style>body{font:16px/1.6 system-ui,sans-serif;max-width:680px;margin:40px auto;padding:0 20px;color:#0B1230}h1{margin:0}small{color:#5C668A}table{width:100%;border-collapse:collapse;margin-top:24px}td{padding:10px 8px;border-bottom:1px solid #E3E7F2}td:first-child{color:#5C668A;width:42%}.b{display:inline-block;margin-top:14px;padding:6px 14px;border-radius:99px;background:#FFE9D6;font-weight:700}</style><body><h1>${esc(opts.siteName)}</h1><small>A subsidiary of TFN Solutions</small><h2>${paid ? 'Payment receipt' : 'Scholarship application receipt'}</h2>${a.ref ? `<span class="b">${esc(a.ref)}</span>` : ''}<table>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td><b>${esc(v)}</b></td></tr>`).join('')}</table><p style="margin-top:28px"><small>${paid ? 'Admissions will share your onboarding details.' : `We will contact you about the online aptitude test. You will receive a decision within ${opts.decisionDays} working days.`}<br>${esc(opts.hubAddress)}.</small></p></body></html>`;
}

export default function ApplyPage() {
  const { showToast } = useToast();
  const {
    applyPreset,
    siteName,
    hubAddress,
    courseFeeLabel,
    courseFeeNaira,
    paymentWindowMinutes,
    scholarshipDecisionDays,
  } = useSite();

  const [A, setA] = useState<ApplyFormState>(freshApply);
  const [err, setErr] = useState<Record<string, string>>({});
  const [applied, setApplied] = useState<AppliedRecord | null>(null);
  const [promoText, setPromoText] = useState('');
  const [promoErr, setPromoErr] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [applicationRef, setApplicationRef] = useState('');
  const [activePayment, setActivePayment] = useState<ApiPaymentResponse | null>(null);
  const [promoData, setPromoData] = useState<ApiPromoValidateResponse | null>(null);
  const [isFetchingReceipt, setIsFetchingReceipt] = useState(false);

  const {
    data: apiProgrammesPage,
    isLoading: isProgsLoading,
    isError: isProgsError,
    refetch: refetchProgs,
  } = useProgrammesQuery({ per_page: 100 });
  const { data: apiCategories } = useProgrammeCategoriesQuery();
  const {
    data: apiScholarships,
    isLoading: isScholsLoading,
    isError: isScholsError,
    refetch: refetchSchols,
  } = useScholarshipsQuery();
  const { data: apiProgDetail } = useProgrammeDetailQuery(A.t || undefined);
  const {
    mutateAsync: submitApplication,
    isPending: isSubmittingApplication,
  } = useSubmitApplicationMutation();
  const { mutateAsync: joinWaitlist, isPending: isJoiningWaitlist } = useJoinWaitlistMutation();
  const isSubmitting = isSubmittingApplication || isJoiningWaitlist;
  const {
    mutateAsync: validatePromo,
    isPending: isValidatingPromo,
  } = useValidatePromoMutation();
  const {
    mutateAsync: initiatePayment,
    isPending: isInitiatingPayment,
  } = useInitiatePaymentMutation();
  const {
    mutateAsync: markTransferMade,
    isPending: isMarkingTransfer,
  } = useMarkTransferMadeMutation();
  const {
    mutateAsync: verifyPayment,
    isPending: isVerifyingPayment,
  } = useVerifyPaymentMutation();

  const {
    data: polledPayment,
    refetch: refetchPaymentStatus,
    isFetching: isCheckingStatus,
  } = usePaymentStatusQuery(activePayment?.reference, A.email.trim(), {
    enabled: false,
    refetchInterval: false,
  });

  const liveSeatsMap = useMemo(() => {
    const map: Record<string, number> = {};
    if (apiProgrammesPage?.data) {
      for (const p of apiProgrammesPage.data) {
        map[p.slug] = p.seats_available;
      }
    }
    return map;
  }, [apiProgrammesPage?.data]);

  const liveSchols = useMemo<Scholarship[]>(() => {
    if (!apiScholarships) return [];
    return apiScholarships.map((s) => ({
      id: s.code,
      n: s.name,
      pct: s.percent,
      ic: s.icon || 'award',
      tag: s.badge || undefined,
      d: s.description,
      req: s.requirements || [],
      ask: s.applicant_prompt || '',
      fin: Boolean(s.requires_financial_circumstances),
      rule:
        s.eligibility_rule?.type === 'gender'
          ? 'female'
          : s.eligibility_rule?.type === 'age_range'
            ? 'age1830'
            : s.eligibility_rule?.type === 'max_age_exclusive'
              ? 'minor'
              : undefined,
    }));
  }, [apiScholarships]);

  const handledPresetKey = useRef(0);
  useEffect(() => {
    if (applyPreset.key <= 0) return;
    const presetProg = applyPreset.type === 'scholarship' ? '' : applyPreset.t || '';
    const summary = apiProgrammesPage?.data?.find((p) => p.slug === presetProg);
    const presetStart =
      freshApply().type !== 'waitlist' && summary && (summary.level_kinds?.length || 0) <= 1
        ? 'Beginner'
        : '';

    // Reset once per click on an apply link. Later programme refreshes must not
    // wipe what the applicant has typed, only fill in a missing starting point.
    if (handledPresetKey.current === applyPreset.key) {
      if (presetStart) {
        setA((prev) =>
          prev.t === presetProg && !prev.start ? { ...prev, start: presetStart } : prev,
        );
      }
      return;
    }
    handledPresetKey.current = applyPreset.key;

    setApplied(null);
    setErr({});
    setPromoText('');
    setPromoErr('');
    const base = freshApply();
    if (applyPreset.type === 'scholarship' && OPEN_TYPES.scholarship) {
      base.type = 'scholarship';
      base.schol = applyPreset.schol || '';
    } else if (presetProg) {
      base.t = presetProg;
      base.start = presetStart;
    }
    setA(base);
  }, [applyPreset, apiProgrammesPage?.data]);

  useEffect(() => {
    if (
      applied ||
      A.step !== 5 ||
      A.pay.method !== 'transfer' ||
      A.pay.state !== 'waiting'
    ) {
      return;
    }
    const timer = setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (A.pay.deadline - current <= 0) {
        setA((prev) => ({
          ...prev,
          pay: { ...prev.pay, state: 'expired' },
        }));
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [applied, A.step, A.pay.method, A.pay.state, A.pay.deadline]);

  const updateField = <K extends keyof ApplyFormState>(key: K, val: ApplyFormState[K]) => {
    setA((prev) => ({ ...prev, [key]: val }));
    setErr((prev) => {
      if (!prev[key as string]) return prev;
      const next = { ...prev };
      delete next[key as string];
      return next;
    });
  };

  const baseCourseFeeNaira =
    apiProgDetail?.slug === A.t && typeof apiProgDetail?.fee_kobo === 'number'
      ? Math.round(apiProgDetail.fee_kobo / 100)
      : (courseFeeNaira ?? 0);

  const discountOf = (state: ApplyFormState) => {
    const d = state.disc;
    if (!d || !baseCourseFeeNaira) return 0;
    return d.pct
      ? Math.round((baseCourseFeeNaira * d.pct) / 100)
      : Math.min(d.flat || 0, baseCourseFeeNaira);
  };
  const payDue = (state: ApplyFormState) => Math.max(0, baseCourseFeeNaira - discountOf(state));

  const t = useMemo(() => {
    if (apiProgDetail && apiProgDetail.slug === A.t) {
      return mapApiDetailToTrack(apiProgDetail);
    }
    const summary = apiProgrammesPage?.data?.find((p) => p.slug === A.t);
    return summary ? mapApiSummaryToTrack(summary) : undefined;
  }, [apiProgDetail, apiProgrammesPage?.data, A.t]);

  // The waitlist always asks; other types only when the programme has two stages.
  const asksStart = A.type === 'waitlist' || t?.levels.length === 2;

  const validateStep = (step: number): boolean => {
    const e: Record<string, string> = {};
    const sc = A.type === 'scholarship' ? liveSchols.find((x) => x.id === A.schol) : undefined;
    const a = ageOf(A.dob);

    if (step === 1) {
      if (A.type === 'scholarship' && !A.schol) e.schol = 'Choose a scholarship to continue.';
      if (!A.t) e.t = 'Choose a programme to continue.';
      if (asksStart && !A.start) e.start = 'Tell us where you’re starting from.';
    }
    if (step === 2) {
      if (A.name.trim().split(/\s+/).length < 2) e.name = 'Enter your first and last name.';
      if (!A.gender) e.gender = 'Choose one option.';
      if (a === null) e.dob = 'Enter your date of birth.';
      else if (a < 0 || a > 100) e.dob = 'Enter a valid date of birth.';

      if (!EMAIL_REGEX.test(A.email.trim())) {
        e.email = 'Enter an email address like name@example.com.';
      }
      if (!NG_PHONE_REGEX.test(A.phone.replace(/[\s-]/g, ''))) {
        e.phone = 'Enter a Nigerian number starting with 07, 08 or 09, or +234.';
      }
      if (A.wa.trim() && !NG_PHONE_REGEX.test(A.wa.replace(/[\s-]/g, ''))) {
        e.wa = 'Enter a Nigerian WhatsApp number, or leave blank to use your phone.';
      }
      if (!A.state) e.state = 'Choose one option.';
      // The waitlist form doesn't ask for a home address, education or current status.
      if (A.type !== 'waitlist') {
        if (!A.address.trim()) e.address = 'Enter your home address or city.';
        if (!A.edu) e.edu = 'Choose one option.';
        if (!A.status) e.status = 'Choose one option.';
      }

      if (a !== null && a < 18) {
        if (A.guardian.trim().split(/\s+/).length < 2) {
          e.guardian = 'Enter the parent or guardian’s first and last name.';
        }
        if (!NG_PHONE_REGEX.test(A.gphone.replace(/[\s-]/g, ''))) {
          e.gphone = 'Enter a Nigerian phone number.';
        }
      }

      if (sc) {
        if (A.motive.trim().length < 30) {
          e.motive = 'Please write a few sentences (at least 30 characters).';
        }
        if (A.support.trim().length < 10) e.support = 'Please add a little more detail.';
        if (sc.fin && A.fin.trim().length < 10) {
          e.fin = 'Please briefly explain your circumstances.';
        }
        if (sc.rule === 'female' && A.gender && A.gender !== 'Female') {
          e.gender =
            'This scholarship is for women. Choose another scholarship or check your details.';
        }
        if (sc.rule === 'age1830' && a !== null && (a < 18 || a > 30) && !e.dob) {
          e.dob = 'The Merit Excellence Award is open to ages 18 to 30.';
        }
        if (sc.rule === 'minor' && a !== null && a >= 18 && !e.dob) {
          e.dob = 'The Young Innovators Bursary is for children and teenagers under 18.';
        }
        if (A.cvFile && A.cvFile.size > 5 * 1024 * 1024) {
          e.cv = 'Supporting document must be 5 MB or smaller.';
        }
      }

      if (!A.consent) e.consent = 'Tick the box so we can process your application.';
    }

    setErr(e);
    return !Object.keys(e).length;
  };

  const focusFirstError = () => {
    setTimeout(() => {
      const f = document.querySelector<HTMLElement>(
        '.fld.err .inp, .fld.err .dd-btn, .check.err input',
      );
      if (f) {
        f.scrollIntoView({ block: 'center' });
        f.focus({ preventScroll: true });
      }
    }, 20);
  };

  const showSubmitError = (error: unknown, fallback: string) => {
    const apiErr = error as { message?: string; status?: number; errors?: Record<string, string[]> };
    if (apiErr?.errors && Object.keys(apiErr.errors).length > 0) {
      const fieldMap: Record<string, string> = {
        programme_slug: 't',
        starting_point: 'start',
        scholarship_code: 'schol',
        whatsapp: 'wa',
        education_level: 'edu',
        current_status: 'status',
        heard_about: 'heard',
        environment: 'env',
        motivation: 'motive',
        supporting_info: 'support',
        supporting_details: 'support',
        financial_circumstances: 'fin',
        document: 'cv',
        guardian_name: 'guardian',
        guardian_phone: 'gphone',
      };
      const mapped: Record<string, string> = {};
      for (const [k, msgs] of Object.entries(apiErr.errors)) {
        if (msgs && msgs.length > 0) {
          mapped[fieldMap[k] || k] = msgs[0];
        }
      }
      setErr(mapped);
      const step1Fields = ['t', 'start', 'schol'];
      if (Object.keys(mapped).some((k) => step1Fields.includes(k))) {
        setA((prev) => ({ ...prev, step: 1 }));
      } else if (Object.keys(mapped).every((k) => k === 'env')) {
        setA((prev) => ({ ...prev, step: 3 }));
      } else {
        setA((prev) => ({ ...prev, step: 2 }));
      }
      focusFirstError();
    }
    showToast(apiErr?.message || fallback);
  };

  const handleNext = async () => {
    if (isSubmitting) return;
    if (!validateStep(A.step)) {
      focusFirstError();
      return;
    }
    if (A.step === 4) {
      const applicantAge = ageOf(A.dob);
      const isMinorApplicant = applicantAge !== null && applicantAge < 18;
      const cleanPhone = A.phone.replace(/[\s-]/g, '');
      const cleanWa = (A.wa.trim() || A.phone).replace(/[\s-]/g, '');

      if (A.type === 'waitlist') {
        try {
          const res = await joinWaitlist({
            programme_slug: A.t,
            starting_point: A.start,
            name: A.name.trim(),
            gender: A.gender,
            dob: A.dob,
            email: A.email.trim(),
            phone: cleanPhone,
            whatsapp: cleanWa,
            state: A.state,
            ...(A.heard ? { heard_about: A.heard } : {}),
            environment: A.env,
            consent: A.consent,
            marketing_consent: A.marketing,
            ...(isMinorApplicant
              ? {
                  guardian_name: A.guardian.trim(),
                  guardian_phone: A.gphone.replace(/[\s-]/g, ''),
                }
              : {}),
          });
          setApplied({
            ...A,
            ref: res?.reference || '',
            kind: 'waitlist',
            progShort: t?.short || A.t,
          });
          setA(freshApply());
          window.scrollTo(0, 0);
          showToast('You’re on the waitlist');
        } catch (error: unknown) {
          showSubmitError(error, 'Could not join the waitlist. Please try again.');
        }
        return;
      }

      const payload: ApiApplicationPayload = {
        type: A.type,
        programme_slug: A.t,
        starting_point: A.start || 'Beginner',
        name: A.name.trim(),
        gender: A.gender,
        dob: A.dob,
        email: A.email.trim(),
        phone: cleanPhone,
        whatsapp: cleanWa,
        state: A.state,
        address: A.address.trim(),
        education_level: A.edu,
        current_status: A.status,
        heard_about: A.heard || 'Other',
        environment: A.env || 'inperson',
        consent: A.consent,
        marketing_consent: A.marketing,
        ...(A.type === 'scholarship'
          ? {
              scholarship_code: A.schol || null,
              motivation: A.motive.trim(),
              supporting_info: A.support.trim(),
              ...(A.fin.trim() ? { financial_circumstances: A.fin.trim() } : {}),
              ...(A.cvFile ? { document: A.cvFile } : {}),
            }
          : {}),
        ...(isMinorApplicant
          ? {
              guardian_name: A.guardian.trim(),
              guardian_phone: A.gphone.replace(/[\s-]/g, ''),
            }
          : {}),
      };

      try {
        const res = await submitApplication(payload);
        const serverRef =
          res?.reference ||
          res?.ref ||
          res?.admission_number ||
          res?.id ||
          '';

        if (A.type === 'scholarship') {
          const matchedSchol = liveSchols.find((x) => x.id === A.schol);
          const feeNaira =
            typeof res?.course_fee_kobo === 'number'
              ? Math.round(res.course_fee_kobo / 100)
              : baseCourseFeeNaira;
          const rec: AppliedRecord = {
            ...A,
            ref: serverRef,
            kind: 'scholarship',
            courseFeeNaira: feeNaira,
            progShort: t?.short || A.t,
            progTools: t?.tools || '',
            scholName: matchedSchol?.n,
            scholPct: matchedSchol?.pct,
          };
          setApplied(rec);
          setApplicationRef('');
          setActivePayment(null);
          setPromoData(null);
          setA(freshApply());
          window.scrollTo(0, 0);
          showToast('Application submitted');
        } else {
          setApplicationRef(serverRef);
          setActivePayment(null);
          setPromoData(null);
          setA((prev) => ({
            ...prev,
            step: 5,
            disc: null,
            pay: { method: '', deadline: 0, state: 'idle', ref: serverRef },
          }));
          window.scrollTo(0, 0);
          showToast(serverRef ? 'Application saved — proceed to payment' : 'Application received');
        }
      } catch (error: unknown) {
        showSubmitError(error, 'Could not submit application. Please try again.');
      }
      return;
    }
    setA((prev) => ({ ...prev, step: prev.step + 1 }));
    window.scrollTo(0, 0);
  };

  const handleBack = () => {
    setErr({});
    setA((prev) => ({ ...prev, step: prev.step - 1 }));
    window.scrollTo(0, 0);
  };

  const finishPayment = (
    method: string,
    paymentRes?: ApiPaymentResponse | null,
    overrideForm?: ApplyFormState,
  ) => {
    const form = overrideForm || A;
    const paidAmount =
      paymentRes && typeof paymentRes.amount_due_kobo === 'number'
        ? Math.round(paymentRes.amount_due_kobo / 100)
        : payDue(form);
    const paidDiscount =
      paymentRes && typeof paymentRes.discount_kobo === 'number'
        ? Math.round(paymentRes.discount_kobo / 100)
        : discountOf(form);

    setApplied({
      ...form,
      ref:
        paymentRes?.application_reference ||
        applicationRef ||
        form.pay.ref ||
        paymentRes?.reference ||
        '',
      paymentRef: paymentRes?.reference || activePayment?.reference,
      kind: 'paid',
      method,
      paidAt: paymentRes?.paid_at
        ? new Date(paymentRes.paid_at).toLocaleString('en-GB')
        : new Date().toLocaleString('en-GB'),
      amount: paidAmount,
      discount: paidDiscount,
      courseFeeNaira:
        paymentRes && typeof paymentRes.fee_kobo === 'number'
          ? Math.round(paymentRes.fee_kobo / 100)
          : baseCourseFeeNaira,
      progShort: t?.short || form.t,
      progTools: t?.tools || '',
    });
    sessionStorage.removeItem('tfn_pending_payment');
    setApplicationRef('');
    setActivePayment(null);
    setPromoData(null);
    setA(freshApply());
    window.scrollTo(0, 0);
    showToast('Payment confirmed');
  };

  // Handle manual payment status check result (used by Bank Transfer "Check payment status")
  useEffect(() => {
    if (!polledPayment) return;
    setActivePayment(polledPayment);
    if (['paid', 'confirmed', 'success'].includes(polledPayment.status)) {
      finishPayment(
        polledPayment.method === 'transfer' ? 'Bank transfer' : 'Online payment',
        polledPayment,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [polledPayment]);

  const handleVerifyOnlinePayment = async (
    paymentRef: string,
    email: string,
    overrideForm?: ApplyFormState,
  ) => {
    try {
      const verified = await verifyPayment({ paymentReference: paymentRef, email });
      setActivePayment(verified);
      if (['paid', 'confirmed', 'success'].includes(verified.status)) {
        finishPayment('Online payment', verified, overrideForm);
      } else {
        setA((prev) => ({
          ...(overrideForm || prev),
          step: 5,
          pay: {
            method: 'online',
            state: 'verifying',
            deadline: 0,
            ref: verified.reference || paymentRef,
          },
        }));
        showToast(`Payment status: ${verified.status}`);
      }
    } catch (error: unknown) {
      const apiErr = error as { message?: string };
      setA((prev) => ({
        ...(overrideForm || prev),
        step: 5,
        pay: {
          method: 'online',
          state: 'verifying',
          deadline: 0,
          ref: paymentRef,
        },
      }));
      showToast(apiErr?.message || 'Could not verify payment yet. Please click Verify payment.');
    }
  };

  // Handle Paystack callback return (`?reference=...` or `?trxref=...`)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlRef = params.get('reference') || params.get('trxref');
    const savedRaw = sessionStorage.getItem('tfn_pending_payment');
    if (!urlRef && !savedRaw) return;
    if (!savedRaw) return;

    let saved: { form: ApplyFormState; paymentRef: string; applicationRef: string } | null = null;
    try {
      saved = JSON.parse(savedRaw);
    } catch {
      sessionStorage.removeItem('tfn_pending_payment');
      return;
    }
    if (!saved) return;

    const refToCheck = urlRef || saved.paymentRef;
    if (!refToCheck || !saved.form?.email) return;

    if (urlRef) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    setApplicationRef(saved.applicationRef);
    handleVerifyOnlinePayment(refToCheck, saved.form.email, saved.form);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const downloadReceipt = async () => {
    if (!applied || isFetchingReceipt) return;
    if (applied.paymentRef && applied.email) {
      setIsFetchingReceipt(true);
      try {
        const signedUrl = await paymentService.getReceiptUrl(
          applied.paymentRef,
          applied.email,
        );
        if (signedUrl) {
          window.open(signedUrl, '_blank', 'noopener,noreferrer');
          showToast('Opening official receipt...');
          setIsFetchingReceipt(false);
          return;
        }
      } catch {
        // Fallback to local HTML receipt if signed URL endpoint is unreachable
      } finally {
        setIsFetchingReceipt(false);
      }
    }
    const el = document.createElement('a');
    el.href = URL.createObjectURL(
      new Blob(
        [
          receiptHTML(applied, {
            siteName,
            hubAddress,
            decisionDays: scholarshipDecisionDays,
          }),
        ],
        { type: 'text/html' },
      ),
    );
    el.download = applied.ref
      ? `TFN-Academy-receipt-${applied.ref}.html`
      : 'TFN-Academy-receipt.html';
    document.body.appendChild(el);
    el.click();
    el.remove();
    setTimeout(() => URL.revokeObjectURL(el.href), 2000);
    showToast('Receipt downloaded');
  };

  const categoryNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    if (apiCategories && apiCategories.length > 0) {
      for (const c of apiCategories) {
        map[c.slug] = c.name;
      }
    }
    return map;
  }, [apiCategories]);

  const progOptsSeats = useMemo(() => {
    if (!apiProgrammesPage?.data) return [];
    return apiProgrammesPage.data.map((p) => {
      const seats = p.seats_available;
      return {
        v: p.slug,
        l: p.short_name,
        ic: p.icon || 'blocks',
        g: categoryNameMap[p.category] || p.category,
        r: `${seats} seats left`,
        rc: seats < 8 ? 'low' : '',
      };
    });
  }, [apiProgrammesPage?.data, categoryNameMap]);

  if (applied) {
    const appliedShort = applied.progShort || t?.short || applied.t;
    const appliedTools = applied.progTools || t?.tools || '';
    const sc =
      applied.kind === 'scholarship'
        ? liveSchols.find((x) => x.id === applied.schol)
        : undefined;
    const scholName = applied.scholName || sc?.n || 'scholarship';
    const scholPct = applied.scholPct ?? sc?.pct ?? 0;
    const appliedFee = applied.courseFeeNaira || 0;
    const first = applied.name.split(' ')[0];

    if (applied.kind === 'waitlist') {
      return (
        <section className="sec">
          <div className="wrap" style={{ maxWidth: 820 }}>
            <div className="panel">
              <div className="okmark">
                <Icon name="check" />
              </div>
              <h2 style={{ fontSize: '2.3rem' }}>You’re on the waitlist</h2>
              <p className="muted">
                Thank you, {first}. We’ve added you to the waitlist for {appliedShort}.
              </p>
              {WHATSAPP_WAITLIST_LINK ? (
                <div className="wa">
                  <span className="wa-ic">
                    <Icon name="message-circle" />
                  </span>
                  <div>
                    <b>Join our WhatsApp community</b>
                    <p>Connect with others and stay updated while you wait.</p>
                  </div>
                  <a
                    className="btn btn-accent"
                    href={WHATSAPP_WAITLIST_LINK}
                    target="_blank"
                    rel="noopener"
                  >
                    Join WhatsApp community
                  </a>
                </div>
              ) : null}
              <dl className="summary" style={{ marginTop: 22 }}>
                {applied.ref ? (
                  <div>
                    <dt>Reference</dt>
                    <dd>{applied.ref}</dd>
                    <span />
                  </div>
                ) : null}
                <div>
                  <dt>Programme</dt>
                  <dd>{appliedShort}</dd>
                  <span />
                </div>
                <div>
                  <dt>Training environment</dt>
                  <dd>{ENV_LABELS[applied.env]}</dd>
                  <span />
                </div>
              </dl>
              <h3 style={{ marginTop: 32 }}>What happens next</h3>
              <div className="next">
                <div>
                  <i>1</i>
                  <span>
                    <b>We contact you when a place opens</b>
                    <br />
                    <span className="muted">
                      Admissions will reach you on {applied.wa || applied.phone} or {applied.email}.
                    </span>
                  </span>
                </div>
                <div>
                  <i>2</i>
                  <span>
                    <b>You decide whether to enrol</b>
                    <br />
                    <span className="muted">There is nothing to pay while you wait.</span>
                  </span>
                </div>
              </div>
              <div className="wnav">
                <Link className="btn btn-line" to={`/programmes/${applied.t}`}>
                  Back to {appliedShort}
                </Link>
                <button
                  type="button"
                  className="btn btn-brand"
                  onClick={() => {
                    setApplied(null);
                    setA(freshApply());
                    window.scrollTo(0, 0);
                  }}
                >
                  Start another application
                </button>
              </div>
            </div>
          </div>
        </section>
      );
    }

    if (applied.kind === 'paid') {
      return (
        <section className="sec">
          <div className="wrap" style={{ maxWidth: 820 }}>
            <div className="panel">
              <div className="okmark">
                <Icon name="check" />
              </div>
              <h2 style={{ fontSize: '2.3rem' }}>Payment confirmed</h2>
              <p className="muted">
                Welcome to {siteName}, {first}. Your seat for {appliedShort} is secured.
              </p>
              {applied.ref ? (
                <div className="ref">
                  <Icon name="flag" />
                  <span>{applied.ref}</span>
                  <button
                    type="button"
                    className="iconbtn sm"
                    aria-label="Copy admission number"
                    title="Copy admission number"
                    onClick={() => {
                      (navigator.clipboard
                        ? navigator.clipboard.writeText(applied.ref)
                        : Promise.reject()
                      ).then(
                        () => showToast('Admission number copied'),
                        () => showToast('Copy not available. Please copy it manually.'),
                      );
                    }}
                  >
                    <Icon name="copy" />
                  </button>
                </div>
              ) : (
                <MissingReferenceNotice subject="payment" />
              )}
              {WHATSAPP_LINK ? (
                <div className="wa">
                  <span className="wa-ic">
                    <Icon name="message-circle" />
                  </span>
                  <div>
                    <b>Join your cohort community</b>
                    <p>
                      Connect with your classmates and instructors in the current cohort WhatsApp
                      group.
                    </p>
                  </div>
                  <a
                    className="btn btn-accent"
                    href={WHATSAPP_LINK}
                    target="_blank"
                    rel="noopener"
                  >
                    Join WhatsApp community
                  </a>
                </div>
              ) : null}

              <dl className="summary" style={{ marginTop: 22 }}>
                <div>
                  <dt>Programme</dt>
                  <dd>{appliedShort}</dd>
                  <span />
                </div>
                {applied.discount && applied.disc ? (
                  <div>
                    <dt>Discount ({applied.disc.code})</dt>
                    <dd>−{ngn(applied.discount)}</dd>
                    <span />
                  </div>
                ) : null}
                <div>
                  <dt>Amount paid</dt>
                  <dd>{ngn(applied.amount || 0)}</dd>
                  <span />
                </div>
                <div>
                  <dt>Payment method</dt>
                  <dd>{applied.method}</dd>
                  <span />
                </div>
                <div>
                  <dt>Paid on</dt>
                  <dd>{applied.paidAt}</dd>
                  <span />
                </div>
                <div>
                  <dt>Training</dt>
                  <dd>In-person, TFN Hub, Awka</dd>
                  <span />
                </div>
              </dl>

              <h3 style={{ marginTop: 32 }}>What happens next</h3>
              <div className="next">
                {WHATSAPP_LINK ? (
                  <div>
                    <i>1</i>
                    <span>
                      <b>Join the WhatsApp community</b>
                      <br />
                      <span className="muted">Use the button above to meet your cohort.</span>
                    </span>
                  </div>
                ) : null}
                <div>
                  <i>{WHATSAPP_LINK ? 2 : 1}</i>
                  <span>
                    <b>Admissions shares your onboarding details</b>
                    <br />
                    <span className="muted">
                      You will receive your start date and timetable on WhatsApp or email (
                      {applied.wa || applied.phone}).
                    </span>
                  </span>
                </div>
                {appliedTools ? (
                  <div>
                    <i>{WHATSAPP_LINK ? 3 : 2}</i>
                    <span>
                      <b>Get set up</b>
                      <br />
                      <span className="muted">Install your programme’s tools: {appliedTools}</span>
                    </span>
                  </div>
                ) : null}
              </div>

              <div className="wnav">
                <button type="button" className="btn btn-accent" onClick={downloadReceipt}>
                  <Icon name="download" />
                  Download receipt
                </button>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <Link className="btn btn-line" to={`/programmes/${applied.t}`}>
                    Back to {appliedShort}
                  </Link>
                  <button
                    type="button"
                    className="btn btn-brand"
                    onClick={() => {
                      setApplied(null);
                      setA(freshApply());
                      window.scrollTo(0, 0);
                    }}
                  >
                    Start another application
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      );
    }

    const cov = appliedFee ? Math.round((appliedFee * scholPct) / 100) : 0;
    return (
      <section className="sec">
        <div className="wrap" style={{ maxWidth: 820 }}>
          <div className="panel">
            <div className="okmark">
              <Icon name="check" />
            </div>
            <h2 style={{ fontSize: '2.3rem' }}>Application received</h2>
            <p className="muted">
              Thank you, {first}. We have your {scholName} application for {appliedShort}, and we
              will get in touch soon.
            </p>
            {applied.ref ? (
              <div className="ref">
                <Icon name="flag" />
                <span>{applied.ref}</span>
                <button
                  type="button"
                  className="iconbtn sm"
                  aria-label="Copy admission number"
                  title="Copy admission number"
                  onClick={() => {
                    (navigator.clipboard
                      ? navigator.clipboard.writeText(applied.ref)
                      : Promise.reject()
                    ).then(
                      () => showToast('Admission number copied'),
                      () => showToast('Copy not available. Please copy it manually.'),
                    );
                  }}
                >
                  <Icon name="copy" />
                </button>
              </div>
            ) : (
              <MissingReferenceNotice subject="application" />
            )}
            <div className="callout" style={{ marginTop: 22 }}>
              <Icon name="download" />
              <span>
                <b>Keep your application receipt.</b> Download it now for your records.
              </span>
            </div>
            <div style={{ marginTop: 14 }}>
              <button type="button" className="btn btn-accent" onClick={downloadReceipt}>
                <Icon name="download" />
                Download application receipt
              </button>
            </div>
            <h3 style={{ marginTop: 32 }}>What happens next</h3>
            <div className="next">
              <div>
                <i>1</i>
                <span>
                  <b>We review your application</b>
                  <br />
                  <span className="muted">
                    Our team checks your details against the scholarship requirements.
                  </span>
                </span>
              </div>
              <div>
                <i>2</i>
                <span>
                  <b>Online aptitude test</b>
                  <br />
                  <span className="muted">We will send you the link. It takes about 45 minutes.</span>
                </span>
              </div>
              <div>
                <i>3</i>
                <span>
                  <b>Decision within {scholarshipDecisionDays} working days</b>
                  <br />
                  <span className="muted">
                    If awarded, {scholName} covers {scholPct}%
                    {appliedFee ? ` (${ngn(cov)}). The balance of ${ngn(Math.max(0, appliedFee - cov))} is paid online or by bank transfer.` : '.'}
                  </span>
                </span>
              </div>
            </div>
            <div className="wnav">
              <Link className="btn btn-line" to="/scholarship">
                Back to scholarships
              </Link>
              <button
                type="button"
                className="btn btn-brand"
                onClick={() => {
                  setApplied(null);
                  setA(freshApply());
                  window.scrollTo(0, 0);
                }}
              >
                Start another application
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const st =
    A.type === 'paid'
      ? ['Course', 'Your details', 'Environment', 'Review', 'Payment']
      : ['Course', 'Your details', 'Environment', 'Review'];
  const pct = Math.round((A.step / st.length) * 100);
  const selectedSeats = t
    ? apiProgDetail?.slug === t.slug && apiProgDetail.seats_available !== undefined
      ? apiProgDetail.seats_available
      : (liveSeatsMap[t.slug] ?? 0)
    : 0;
  const liveFeeNaira =
    apiProgDetail?.slug === A.t && typeof apiProgDetail?.fee_kobo === 'number'
      ? Math.round(apiProgDetail.fee_kobo / 100)
      : courseFeeNaira;
  // Payment needs the server's application reference; without one we ask the applicant to contact us.
  const hasPayRef = Boolean(applicationRef || A.pay.ref);
  const selectedFeeLabel =
    apiProgDetail?.slug === A.t && apiProgDetail?.fee
      ? apiProgDetail.fee
      : liveFeeNaira !== null
        ? ngn(liveFeeNaira)
        : courseFeeLabel || '—';
  const sc = A.type === 'scholarship' ? liveSchols.find((x) => x.id === A.schol) : undefined;
  const age = ageOf(A.dob);
  const minor = age !== null && age < 18;

  const nextLabel =
    A.step === 4
      ? A.type === 'scholarship'
        ? 'Submit application'
        : A.type === 'waitlist'
          ? 'Apply for waitlist'
          : 'Continue to payment'
      : 'Continue';

  const liveDiscountNaira =
    activePayment && typeof activePayment.discount_kobo === 'number'
      ? Math.round(activePayment.discount_kobo / 100)
      : promoData && typeof promoData.discount_kobo === 'number'
        ? Math.round(promoData.discount_kobo / 100)
        : discountOf(A);

  const liveTotalDueNaira =
    activePayment && typeof activePayment.amount_due_kobo === 'number'
      ? Math.round(activePayment.amount_due_kobo / 100)
      : promoData && typeof promoData.total_due_kobo === 'number'
        ? Math.round(promoData.total_due_kobo / 100)
        : liveFeeNaira !== null
          ? Math.max(0, liveFeeNaira - liveDiscountNaira)
          : null;

  const liveTotalDueLabel =
    activePayment?.amount_due ||
    promoData?.total_due ||
    (liveTotalDueNaira !== null ? ngn(liveTotalDueNaira) : '—');

  const liveDiscountLabel =
    activePayment?.discount ||
    promoData?.discount ||
    (liveDiscountNaira > 0 ? ngn(liveDiscountNaira) : '');

  const handleApplyPromo = async () => {
    if (['processing', 'verifying'].includes(A.pay.state) || isValidatingPromo) return;
    const code = promoText.trim().toUpperCase();
    if (!code) {
      setPromoErr('Enter a discount code.');
      return;
    }

    const appRef = applicationRef || A.pay.ref;
    if (!appRef) {
      setPromoErr('Please submit your application details first before applying a discount code.');
      return;
    }

    try {
      const res = await validatePromo({
        code,
        application_reference: appRef,
      });
      setPromoData(res);
      setA((prev) => ({
        ...prev,
        disc: {
          code: res.code,
          label: res.label,
          pct: res.type === 'percent' ? res.value : undefined,
          flat: res.type !== 'percent' ? Math.round(res.discount_kobo / 100) : undefined,
        },
      }));
      setPromoErr('');
      setPromoText('');
      showToast(`${res.code} applied: ${res.label}`);
    } catch (error: unknown) {
      const apiErr = error as { message?: string };
      setPromoErr(apiErr?.message || 'That code isn’t valid or has expired.');
    }
  };

  const handleInitiateTransfer = async () => {
    const appRef = applicationRef || A.pay.ref;
    if (!appRef) {
      showToast('Application reference is missing. Please go back and submit again.');
      return;
    }

    setA((prev) => ({
      ...prev,
      pay: { ...prev.pay, method: 'transfer', state: 'processing' },
    }));

    try {
      const res = await initiatePayment({
        applicationReference: appRef,
        payload: {
          method: 'transfer',
          promo_code: A.disc?.code || undefined,
          callback_url: `${window.location.origin}/apply`,
          email: A.email.trim(),
        },
      });
      setActivePayment(res);
      const deadline = res.expires_at
        ? new Date(res.expires_at).getTime()
        : Date.now() + (res.seconds_remaining ?? paymentWindowMinutes * 60) * 1000;
      setNowMs(Date.now());
      setA((prev) => ({
        ...prev,
        pay: {
          method: 'transfer',
          state: res.status === 'awaiting_verification' ? 'verifying' : 'waiting',
          deadline,
          ref: res.narration || res.reference,
        },
      }));
    } catch (error: unknown) {
      const apiErr = error as { message?: string };
      setA((prev) => ({
        ...prev,
        pay: { ...prev.pay, method: '', state: 'idle' },
      }));
      showToast(apiErr?.message || 'Could not initiate bank transfer. Please try again.');
    }
  };

  const handleInitiateOnline = async () => {
    const appRef = applicationRef || A.pay.ref;
    if (!appRef) {
      showToast('Application reference is missing. Please go back and submit again.');
      return;
    }

    setA((prev) => ({
      ...prev,
      pay: { ...prev.pay, method: 'online', state: 'processing' },
    }));

    try {
      const res = await initiatePayment({
        applicationReference: appRef,
        payload: {
          method: 'online',
          promo_code: A.disc?.code || undefined,
          callback_url: `${window.location.origin}/apply`,
          email: A.email.trim(),
        },
      });
      setActivePayment(res);

      if (['paid', 'confirmed', 'success'].includes(res.status)) {
        finishPayment('Online payment', res);
        return;
      }

      const checkoutUrl =
        res.authorization_url || res.checkout_url || res.payment_url;
      let accessCode = res.access_code || null;
      if (!accessCode && checkoutUrl) {
        const match = checkoutUrl.match(/checkout\.paystack\.com\/([A-Za-z0-9]+)/i);
        if (match?.[1]) accessCode = match[1];
      }

      if (accessCode) {
        try {
          const popup = new PaystackPop();
          popup.resumeTransaction(accessCode, {
            onSuccess: () => {
              setA((prev) => ({
                ...prev,
                pay: { ...prev.pay, method: 'online', state: 'verifying', ref: res.reference },
              }));
              handleVerifyOnlinePayment(res.reference, A.email.trim());
            },
            onCancel: () => {
              setA((prev) => ({
                ...prev,
                pay: { ...prev.pay, method: 'online', state: 'idle' },
              }));
              showToast('Payment cancelled. You can try again anytime.');
            },
            onError: () => {
              setA((prev) => ({
                ...prev,
                pay: { ...prev.pay, method: 'online', state: 'idle' },
              }));
              showToast('Payment window could not load. Please try again.');
            },
          });
          return;
        } catch {
          // Fall through to hosted checkout redirect if inline popup fails
        }
      }

      if (checkoutUrl) {
        sessionStorage.setItem(
          'tfn_pending_payment',
          JSON.stringify({
            form: A,
            paymentRef: res.reference,
            applicationRef: appRef,
          }),
        );
        window.location.href = checkoutUrl;
        return;
      }

      setA((prev) => ({
        ...prev,
        pay: { ...prev.pay, method: 'online', state: 'verifying', ref: res.reference },
      }));
      handleVerifyOnlinePayment(res.reference, A.email.trim());
    } catch (error: unknown) {
      const apiErr = error as { message?: string };
      setA((prev) => ({
        ...prev,
        pay: { ...prev.pay, method: 'online', state: 'idle' },
      }));
      showToast(apiErr?.message || 'Could not start online payment. Please try again.');
    }
  };

  const handleMarkTransferMade = async () => {
    if (!activePayment?.reference || isMarkingTransfer) return;
    try {
      const res = await markTransferMade({
        paymentReference: activePayment.reference,
        email: A.email.trim(),
      });
      setActivePayment(res);
      if (['paid', 'confirmed', 'success'].includes(res.status)) {
        finishPayment('Bank transfer', res);
      } else {
        setA((prev) => ({
          ...prev,
          pay: { ...prev.pay, state: 'verifying' },
        }));
        showToast('Transfer noted — awaiting verification');
      }
    } catch (error: unknown) {
      const apiErr = error as { message?: string };
      showToast(apiErr?.message || 'Could not confirm transfer. Please try again.');
    }
  };

  return (
    <>
      <section className="phead" style={{ paddingTop: 28, paddingBottom: 32 }}>
        <div className="wrap">
          <div className="crumbs">
            <Link to="/">Home</Link>
            <Icon name="chevron-down" />
            <span>Apply</span>
          </div>
          <h1 style={{ maxWidth: 'none' }}>
            {A.type === 'scholarship'
              ? 'Apply for a scholarship'
              : A.type === 'waitlist'
                ? 'Apply for the waitlist'
                : `Apply to ${siteName}`}
          </h1>
        </div>
      </section>

      <section className="sec-end">
        <div className="wrap apply">
          <ol className="stepper" style={{ ['--n' as string]: st.length }}>
            {st.map((s, i) => (
              <li
                key={s}
                className={A.step === i + 1 ? 'cur' : A.step > i + 1 ? 'done' : ''}
              >
                <span className="d">{A.step > i + 1 ? <Icon name="check" /> : i + 1}</span>
                <span className="l">{s}</span>
              </li>
            ))}
          </ol>

          <div>
            <div className="aprog">
              <div className="ap-top">
                <b>
                  Step {A.step} of {st.length}: {st[A.step - 1]}
                </b>
                <span>{pct}% complete</span>
              </div>
              <div className="ap-bar">
                <i style={{ width: `${pct}%` }} />
              </div>
            </div>

            <div className="panel plain">
              {A.step === 1 && (
                <>
                  <h2>Choose your course</h2>
                  <p className="muted">
                    Tell us how you’d like to apply, then pick your programme.
                  </p>
                  <div className="opts g3">
                    {(
                      [
                        [
                          'waitlist',
                          'Apply for waitlist',
                          'Join the list and we’ll contact you when a place opens.',
                        ],
                        [
                          'paid',
                          'Enrol',
                          'Choose a programme and pay the standard course fee to secure your seat.',
                        ],
                        [
                          'scholarship',
                          'Apply for a scholarship',
                          'Apply for a scholarship or grant that covers part or all of the fee.',
                        ],
                      ] as const
                    ).map(([k, h, s]) => (
                      <button
                        key={k}
                        type="button"
                        disabled={!OPEN_TYPES[k]}
                        className={`opt ${A.type === k ? 'on' : ''} ${OPEN_TYPES[k] ? '' : 'disabled'}`.trim()}
                        onClick={() => {
                          setA((prev) => ({
                            ...prev,
                            type: k,
                            schol: k === 'scholarship' ? prev.schol : '',
                            // Remote is only open to the waitlist, so never carry it to other types.
                            env: k === 'waitlist' ? prev.env : 'inperson',
                          }));
                          setErr({});
                        }}
                      >
                        <span>
                          <b>{h}</b>
                          <span>{s}</span>
                        </span>
                        {OPEN_TYPES[k] ? (
                          <span className="rad">
                            {A.type === k ? <Icon name="check" /> : null}
                          </span>
                        ) : (
                          <span className="pill">Closed</span>
                        )}
                      </button>
                    ))}
                  </div>

                  {A.type === 'scholarship' ? (
                    <>
                      <div style={{ marginTop: 24 }}>
                        {isScholsError && !apiScholarships ? (
                          <SectionError
                            compact
                            title="Couldn’t load scholarships"
                            message="Please check your connection and try again."
                            onRetry={() => void refetchSchols()}
                          />
                        ) : (
                          <div className={`fld ${err.schol ? 'err' : ''}`.trim()}>
                            <label htmlFor="dd-apply.schol">Scholarship</label>
                            {isScholsLoading && !apiScholarships ? (
                              <Skeleton height="48px" radius="12px" />
                            ) : (
                              <CustomDropdown
                                id="apply.schol"
                                value={A.schol}
                                onChange={(v) => updateField('schol', v)}
                                options={liveSchols.map((x) => ({
                                  v: x.id,
                                  l: x.n,
                                  ic: x.ic,
                                  r: covShort(x),
                                }))}
                                placeholder="Choose a scholarship"
                              />
                            )}
                            {err.schol ? (
                              <span className="emsg">
                                <Icon name="circle-alert" />
                                {err.schol}
                              </span>
                            ) : null}
                          </div>
                        )}
                      </div>
                      {sc ? (
                        <div className="callout" style={{ marginTop: 14 }}>
                          <Icon name="award" />
                          <span>
                            <b>
                              {sc.n}: {covLong(sc)}.
                            </b>{' '}
                            {sc.req.join(', ')}.
                          </span>
                        </div>
                      ) : null}
                    </>
                  ) : null}

                  <div style={{ marginTop: 24 }}>
                    {isProgsError && !apiProgrammesPage ? (
                      <SectionError
                        compact
                        title="Couldn’t load programmes"
                        message="Please check your connection and try again."
                        onRetry={() => void refetchProgs()}
                      />
                    ) : (
                      <div className={`fld ${err.t ? 'err' : ''}`.trim()}>
                        <label htmlFor="dd-apply.t">Programme</label>
                        {isProgsLoading && !apiProgrammesPage ? (
                          <Skeleton height="48px" radius="12px" />
                        ) : (
                          <CustomDropdown
                            id="apply.t"
                            value={A.t}
                            onChange={(v) => {
                              const chosen = apiProgrammesPage?.data?.find((p) => p.slug === v);
                              setA((prev) => ({
                                ...prev,
                                t: v,
                                start:
                                  prev.type === 'waitlist'
                                    ? prev.start
                                    : chosen && (chosen.level_kinds?.length || 0) <= 1
                                      ? 'Beginner'
                                      : '',
                                prev: true,
                              }));
                              setErr((prev) => {
                                const next = { ...prev };
                                delete next.t;
                                delete next.start;
                                return next;
                              });
                            }}
                            options={
                              A.type === 'waitlist'
                                ? progOptsSeats.map((o) => ({ ...o, r: undefined }))
                                : progOptsSeats
                            }
                            placeholder="Select a programme"
                            searchPlaceholder="Search programmes"
                          />
                        )}
                        {err.t ? (
                          <span className="emsg">
                            <Icon name="circle-alert" />
                            {err.t}
                          </span>
                        ) : null}
                      </div>
                    )}
                  </div>

                  {t ? (
                    <div className={`prev ${A.prev ? 'open' : ''}`.trim()}>
                      <button
                        type="button"
                        aria-expanded={A.prev}
                        onClick={() => updateField('prev', !A.prev)}
                      >
                        <span className="ti">
                          <Icon name={t.ic} />
                        </span>
                        <span>
                          <b>{t.short}</b>
                          <span className="s">{t.line}</span>
                        </span>
                        <Icon name="chevron-down" className="cv" />
                      </button>
                      <div className="bw">
                        <div className="bi">
                          <div className="pv">
                            <div className="chips">
                              {A.type !== 'waitlist' ? (
                                <span
                                  className={`pill ${selectedSeats < 8 ? 'ac' : ''}`.trim()}
                                >
                                  <Icon name="users" />
                                  {selectedSeats} seats available
                                  {selectedSeats < 8 ? ', filling fast' : ''}
                                </span>
                              ) : null}
                              <span className="pill">
                                {t.levels.length === 2
                                  ? 'Beginner and Advanced stages'
                                  : 'One complete course'}
                              </span>
                              {t.certs.length > 0 ? (
                                <span className="pill ac">{t.certs.length} certifications</span>
                              ) : null}
                              <span className="pill">
                                {A.type === 'waitlist' ? 'In-person or remote' : 'In-person'}
                              </span>
                            </div>
                            {t.levels[0]?.mods?.length ? (
                              <div>
                                <h5>What you’ll cover</h5>
                                <ol>
                                  {t.levels[0].mods
                                    .filter(
                                      (m) =>
                                        !/^capstone/i.test(m.n) && !/^certification/i.test(m.n),
                                    )
                                    .slice(0, 5)
                                    .map((m) => (
                                      <li key={m.n}>{m.n}</li>
                                    ))}
                                </ol>
                              </div>
                            ) : null}
                            {t.certs.length > 0 ? (
                              <div>
                                <h5>Certifications</h5>
                                <div className="chips">
                                  {t.certs.slice(0, 3).map((c) => (
                                    <span key={c} className="tag">
                                      {c}
                                    </span>
                                  ))}
                                  {t.certs.length > 3 ? (
                                    <span className="tag">+{t.certs.length - 3} more</span>
                                  ) : null}
                                </div>
                              </div>
                            ) : null}
                            <div>
                              <Link className="tlink" to={`/programmes/${t.slug}`}>
                                Read the full programme <Icon name="arrow-right" />
                              </Link>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {asksStart ? (
                    <>
                      <div className="sub">Where are you starting from?</div>
                      {err.start ? (
                        <span className="emsg">
                          <Icon name="circle-alert" />
                          {err.start}
                        </span>
                      ) : null}
                      <div className="opts g3">
                        {(
                          [
                            ['Beginner', 'I’m new to this', 'I’m starting from the basics.'],
                            [
                              'Advanced',
                              'I already have experience',
                              'I know the basics and want to go further.',
                            ],
                            ['Unsure', 'I’m not sure yet', 'Admissions will help me decide.'],
                          ] as const
                        ).map(([k, h, s]) => (
                          <button
                            key={k}
                            type="button"
                            className={`opt ${A.start === k ? 'on' : ''}`.trim()}
                            onClick={() => updateField('start', k)}
                          >
                            <span>
                              <b>{h}</b>
                              <span>{s}</span>
                            </span>
                            <span className="rad">
                              {A.start === k ? <Icon name="check" /> : null}
                            </span>
                          </button>
                        ))}
                      </div>
                    </>
                  ) : null}

                  <div className="callout" style={{ marginTop: 24 }}>
                    <Icon name="info" />
                    {A.type === 'waitlist' ? (
                      <span>
                        <b>No payment is needed to join the waitlist.</b> We’ll contact you when a
                        place opens.
                      </span>
                    ) : (
                      <span>
                        {t ? (
                          <b>
                            Course fee for {t.short}: {selectedFeeLabel}.
                          </b>
                        ) : (
                          <>
                            <b>Standard course fee: {selectedFeeLabel}.</b> Some programmes may be
                            priced differently.
                          </>
                        )}{' '}
                        {A.type === 'paid'
                          ? 'You will pay after reviewing your application.'
                          : 'Scholarships cover part or all of this fee.'}
                      </span>
                    )}
                  </div>
                </>
              )}

              {A.step === 2 && (
                <>
                  <h2>Your details</h2>
                  <p className="muted">
                    We use these to review your application and keep in touch.
                  </p>
                  <div className="form">
                    <div className="sub" style={{ margin: 0 }}>
                      Personal information
                    </div>

                    <div className={`fld ${err.name ? 'err' : ''}`.trim()}>
                      <label htmlFor="apply-name">Full name</label>
                      <input
                        className="inp"
                        id="apply-name"
                        type="text"
                        value={A.name}
                        onChange={(e) => updateField('name', e.target.value)}
                        placeholder="First and last name"
                        autoComplete="name"
                      />
                      {err.name ? (
                        <span className="emsg">
                          <Icon name="circle-alert" />
                          {err.name}
                        </span>
                      ) : null}
                    </div>

                    <div className="f2">
                      <div className={`fld ${err.gender ? 'err' : ''}`.trim()}>
                        <label htmlFor="dd-apply.gender">Gender</label>
                        <CustomDropdown
                          id="apply.gender"
                          value={A.gender}
                          onChange={(v) => updateField('gender', v)}
                          options={['Female', 'Male', 'Prefer not to say'].map((v) => ({
                            v,
                            l: v,
                          }))}
                          placeholder="Choose one"
                        />
                        {err.gender ? (
                          <span className="emsg">
                            <Icon name="circle-alert" />
                            {err.gender}
                          </span>
                        ) : null}
                      </div>

                      <div className={`fld ${err.dob ? 'err' : ''}`.trim()}>
                        <label htmlFor="apply-dob">Date of birth</label>
                        <input
                          className="inp"
                          id="apply-dob"
                          type="date"
                          max={ymd(new Date())}
                          value={A.dob}
                          onChange={(e) => updateField('dob', e.target.value)}
                        />
                        {err.dob ? (
                          <span className="emsg">
                            <Icon name="circle-alert" />
                            {err.dob}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div id="gblock" className="form" hidden={!minor}>
                      <div className="callout">
                        <Icon name="info" />
                        <span>
                          Because the applicant is under 18, please add a parent or guardian’s
                          details.
                        </span>
                      </div>
                      <div className="f2">
                        <div className={`fld ${err.guardian ? 'err' : ''}`.trim()}>
                          <label htmlFor="apply-guardian">Parent or guardian’s name</label>
                          <input
                            className="inp"
                            id="apply-guardian"
                            type="text"
                            value={A.guardian}
                            onChange={(e) => updateField('guardian', e.target.value)}
                          />
                          {err.guardian ? (
                            <span className="emsg">
                              <Icon name="circle-alert" />
                              {err.guardian}
                            </span>
                          ) : null}
                        </div>

                        <div className={`fld ${err.gphone ? 'err' : ''}`.trim()}>
                          <label htmlFor="apply-gphone">Parent or guardian’s phone</label>
                          <input
                            className="inp"
                            id="apply-gphone"
                            type="tel"
                            placeholder="0803 123 4567"
                            value={A.gphone}
                            onChange={(e) => updateField('gphone', e.target.value)}
                          />
                          {err.gphone ? (
                            <span className="emsg">
                              <Icon name="circle-alert" />
                              {err.gphone}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="f2">
                      <div className={`fld ${err.email ? 'err' : ''}`.trim()}>
                        <label htmlFor="apply-email">Email address</label>
                        <input
                          className="inp"
                          id="apply-email"
                          type="email"
                          placeholder="you@example.com"
                          autoComplete="email"
                          value={A.email}
                          onChange={(e) => updateField('email', e.target.value)}
                        />
                        {err.email ? (
                          <span className="emsg">
                            <Icon name="circle-alert" />
                            {err.email}
                          </span>
                        ) : null}
                      </div>

                      <div className={`fld ${err.phone ? 'err' : ''}`.trim()}>
                        <label htmlFor="apply-phone">Phone number</label>
                        <input
                          className="inp"
                          id="apply-phone"
                          type="tel"
                          placeholder="0803 123 4567"
                          autoComplete="tel"
                          value={A.phone}
                          onChange={(e) => updateField('phone', e.target.value)}
                        />
                        {err.phone ? (
                          <span className="emsg">
                            <Icon name="circle-alert" />
                            {err.phone}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="f2">
                      <div className={`fld ${err.wa ? 'err' : ''}`.trim()}>
                        <label htmlFor="apply-wa">WhatsApp number</label>
                        <input
                          className="inp"
                          id="apply-wa"
                          type="tel"
                          placeholder="Same as phone if left blank"
                          value={A.wa}
                          onChange={(e) => updateField('wa', e.target.value)}
                        />
                        <span className="hint">Used to add you to your cohort community.</span>
                        {err.wa ? (
                          <span className="emsg">
                            <Icon name="circle-alert" />
                            {err.wa}
                          </span>
                        ) : null}
                      </div>

                      <div className={`fld ${err.state ? 'err' : ''}`.trim()}>
                        <label htmlFor="dd-apply.state">State of residence</label>
                        <CustomDropdown
                          id="apply.state"
                          value={A.state}
                          onChange={(v) => updateField('state', v)}
                          options={STATES.map((v) => ({ v, l: v }))}
                          placeholder="Choose a state"
                          searchPlaceholder="Search states"
                        />
                        {err.state ? (
                          <span className="emsg">
                            <Icon name="circle-alert" />
                            {err.state}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {A.type !== 'waitlist' ? (
                      <>
                        <div className={`fld ${err.address ? 'err' : ''}`.trim()}>
                          <label htmlFor="apply-address">Home address or city</label>
                          <input
                            className="inp"
                            id="apply-address"
                            type="text"
                            placeholder="Street, town or city"
                            autoComplete="street-address"
                            value={A.address}
                            onChange={(e) => updateField('address', e.target.value)}
                          />
                          {err.address ? (
                            <span className="emsg">
                              <Icon name="circle-alert" />
                              {err.address}
                            </span>
                          ) : null}
                        </div>

                        <div className="sub" style={{ margin: '6px 0 0' }}>
                          Background
                        </div>

                        <div className="f2">
                          <div className={`fld ${err.edu ? 'err' : ''}`.trim()}>
                            <label htmlFor="dd-apply.edu">Education level</label>
                            <CustomDropdown
                              id="apply.edu"
                              value={A.edu}
                              onChange={(v) => updateField('edu', v)}
                              options={[
                                'Primary or secondary school student',
                                'SSCE holder',
                                'ND or HND',
                                'University student',
                                'University graduate',
                                'Postgraduate',
                                'Other',
                              ].map((v) => ({ v, l: v }))}
                              placeholder="Choose one"
                            />
                            {err.edu ? (
                              <span className="emsg">
                                <Icon name="circle-alert" />
                                {err.edu}
                              </span>
                            ) : null}
                          </div>

                          <div className={`fld ${err.status ? 'err' : ''}`.trim()}>
                            <label htmlFor="dd-apply.status">What are you doing now?</label>
                            <CustomDropdown
                              id="apply.status"
                              value={A.status}
                              onChange={(v) => updateField('status', v)}
                              options={[
                                'In school or university',
                                'Graduate, looking for work',
                                'Working full-time',
                                'Self-employed or running a business',
                                'Something else',
                              ].map((v) => ({ v, l: v }))}
                              placeholder="Choose one"
                            />
                            {err.status ? (
                              <span className="emsg">
                                <Icon name="circle-alert" />
                                {err.status}
                              </span>
                            ) : null}
                          </div>
                        </div>

                      </>
                    ) : null}

                    <div className="fld">
                      <label htmlFor="dd-apply.heard">How did you hear about us?</label>
                      <CustomDropdown
                        id="apply.heard"
                        value={A.heard}
                        onChange={(v) => updateField('heard', v)}
                        options={[
                          'Instagram',
                          'TikTok',
                          'X (Twitter)',
                          'LinkedIn',
                          'WhatsApp',
                          'Friend or family',
                          'Event or school visit',
                          'Search engine',
                          'Other',
                        ].map((v) => ({ v, l: v }))}
                        placeholder="Choose one"
                      />
                    </div>

                    {sc ? (
                      <>
                        <div className="sub" style={{ margin: '10px 0 0' }}>
                          Scholarship application: {sc.n}
                        </div>
                        <div className="callout">
                          <Icon name="award" />
                          <span>
                            <b>Requirements:</b> {sc.req.join(', ')}.
                          </span>
                        </div>

                        <div className={`fld ${err.motive ? 'err' : ''}`.trim()}>
                          <label htmlFor="apply-motive">Letter of motivation</label>
                          <textarea
                            className="inp"
                            id="apply-motive"
                            placeholder="Tell us about your goals and why you should receive this scholarship."
                            value={A.motive}
                            onChange={(e) => updateField('motive', e.target.value)}
                          />
                          {err.motive ? (
                            <span className="emsg">
                              <Icon name="circle-alert" />
                              {err.motive}
                            </span>
                          ) : null}
                        </div>

                        <div className={`fld ${err.support ? 'err' : ''}`.trim()}>
                          <label htmlFor="apply-support">Supporting information</label>
                          <textarea
                            className="inp"
                            id="apply-support"
                            placeholder={sc.ask}
                            value={A.support}
                            onChange={(e) => updateField('support', e.target.value)}
                          />
                          {err.support ? (
                            <span className="emsg">
                              <Icon name="circle-alert" />
                              {err.support}
                            </span>
                          ) : null}
                        </div>

                        {sc.fin ? (
                          <div className={`fld ${err.fin ? 'err' : ''}`.trim()}>
                            <label htmlFor="apply-fin">Financial circumstances</label>
                            <textarea
                              className="inp"
                              id="apply-fin"
                              placeholder="Briefly explain your situation. You may be asked for evidence later."
                              value={A.fin}
                              onChange={(e) => updateField('fin', e.target.value)}
                            />
                            {err.fin ? (
                              <span className="emsg">
                                <Icon name="circle-alert" />
                                {err.fin}
                              </span>
                            ) : null}
                          </div>
                        ) : null}

                        <div className={`fld ${err.cv ? 'err' : ''}`.trim()}>
                          <label>
                            Supporting documents <span className="muted">(optional)</span>
                          </label>
                          <label className="upload">
                            <Icon name="file-up" />
                            <span id="cvname-apply">
                              {A.cv || 'Choose a file (PDF, Word or image, max 5 MB)'}
                            </span>
                            <input
                              type="file"
                              accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,image/*"
                              onChange={(e) => {
                                const f = e.target.files?.[0] || null;
                                setA((prev) => ({
                                  ...prev,
                                  cv: f ? f.name : '',
                                  cvFile: f,
                                }));
                                setErr((prev) => {
                                  if (!prev.cv) return prev;
                                  const next = { ...prev };
                                  delete next.cv;
                                  return next;
                                });
                              }}
                            />
                          </label>
                          {err.cv ? (
                            <span className="emsg">
                              <Icon name="circle-alert" />
                              {err.cv}
                            </span>
                          ) : null}
                        </div>
                      </>
                    ) : null}

                    <label
                      className={`check ${A.consent ? 'on' : ''} ${err.consent ? 'err' : ''}`.trim()}
                    >
                      <input
                        type="checkbox"
                        id="apply-consent"
                        checked={A.consent}
                        onChange={(e) => updateField('consent', e.target.checked)}
                      />
                      <span>
                        <b>
                          I confirm the information I have given is accurate and agree that{' '}
                          {siteName} can store and use it to manage my application and contact me
                          about it.
                        </b>
                        <span>Required to apply.</span>
                      </span>
                    </label>
                    {err.consent ? (
                      <span className="emsg">
                        <Icon name="circle-alert" />
                        {err.consent}
                      </span>
                    ) : null}

                    <label className={`check ${A.marketing ? 'on' : ''}`.trim()}>
                      <input
                        type="checkbox"
                        id="apply-marketing"
                        checked={A.marketing}
                        onChange={(e) => updateField('marketing', e.target.checked)}
                      />
                      <span>
                        <b>
                          I agree that {siteName} can send me updates about future cohorts, events
                          and offers.
                        </b>
                        <span>Optional. Your choice does not affect your application.</span>
                      </span>
                    </label>
                  </div>
                </>
              )}

              {A.step === 3 && (
                <>
                  <h2>Training environment</h2>
                  <p className="muted">Choose how you will learn.</p>
                  <div className="opts g2">
                    <button
                      type="button"
                      className={`opt ${A.env === 'inperson' ? 'on' : ''}`.trim()}
                      onClick={() => updateField('env', 'inperson')}
                    >
                      <span>
                        <b>In-person</b>
                        <span>Learn on site with classmates and hands-on support</span>
                      </span>
                      <span className="rad">
                        {A.env === 'inperson' ? <Icon name="check" /> : null}
                      </span>
                    </button>
                    {A.type === 'waitlist' ? (
                      <button
                        type="button"
                        className={`opt ${A.env === 'remote' ? 'on' : ''}`.trim()}
                        onClick={() => updateField('env', 'remote')}
                      >
                        <span>
                          <b>Remote learning</b>
                          <span>Online and virtual classes</span>
                        </span>
                        <span className="rad">
                          {A.env === 'remote' ? <Icon name="check" /> : null}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="opt disabled"
                        aria-disabled="true"
                        onClick={() =>
                          showToast('Remote learning is coming soon. Please choose in-person.')
                        }
                      >
                        <span>
                          <b>Remote learning</b>
                          <span>Online and virtual classes</span>
                        </span>
                        <span className="pill ac">Coming soon</span>
                      </button>
                    )}
                  </div>
                  {err.env ? (
                    <span className="emsg" style={{ marginTop: 12 }}>
                      <Icon name="circle-alert" />
                      {err.env}
                    </span>
                  ) : null}
                  {A.env === 'inperson' ? (
                    <>
                      <div className="sub">Training location</div>
                      <div className="loc">
                        <Icon name="map-pin" />
                        <div>
                          <b>TFN Hub, Awka</b>
                          <span className="small muted">{hubAddress}</span>
                        </div>
                      </div>
                    </>
                  ) : null}
                  {A.type !== 'waitlist' ? (
                    <p className="small muted" style={{ marginTop: 14 }}>
                      Remote learning is not yet open for applications. Your place will be in-person
                      at our Awka location.
                    </p>
                  ) : null}
                </>
              )}

              {A.step === 4 && t && (
                <>
                  <h2>Review your application</h2>
                  <p className="muted">
                    Check everything before you{' '}
                    {A.type === 'scholarship'
                      ? 'submit'
                      : A.type === 'waitlist'
                        ? 'apply for the waitlist'
                        : 'continue to payment'}
                    .
                  </p>
                  <dl className="summary">
                    {(
                      [
                        [
                          'Application',
                          A.type === 'scholarship' && sc
                            ? 'Scholarship: ' + sc.n
                            : A.type === 'waitlist'
                              ? 'Waitlist'
                              : 'Enrol',
                          1,
                        ],
                        ['Programme', t.short, 1],
                        ...(A.start
                          ? ([
                              [
                                'Starting point',
                                {
                                  Beginner: 'New to this',
                                  Advanced: 'Already experienced',
                                  Unsure: 'Not sure yet',
                                }[A.start] || A.start,
                                1,
                              ],
                            ] as Array<[string, string, number]>)
                          : []),
                        ['Name', A.name, 2],
                        ['Gender', A.gender, 2],
                        ['Date of birth', fdate(A.dob), 2],
                        ['Email', A.email, 2],
                        ['Phone', A.phone, 2],
                        ['WhatsApp', A.wa || A.phone, 2],
                        ...((A.type === 'waitlist'
                          ? [['State of residence', A.state, 2]]
                          : [
                              ['Location', `${A.state}, ${A.address}`, 2],
                              ['Education', A.edu, 2],
                            ]) as Array<[string, string, number]>),
                        ['Updates and offers', A.marketing ? 'Yes, send me updates' : 'No', 2],
                        ['Training environment', ENV_LABELS[A.env], 3],
                      ] as Array<[string, string, number]>
                    ).map(([k, v, s]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{v}</dd>
                        <button
                          type="button"
                          className="linkbtn small"
                          onClick={() => {
                            setErr({});
                            setA((prev) => ({ ...prev, step: s }));
                            window.scrollTo(0, 0);
                          }}
                        >
                          Edit
                        </button>
                      </div>
                    ))}
                  </dl>

                  {A.type === 'scholarship' && sc ? (
                    <div className="costbox">
                      <div>
                        <span className="muted">Course fee</span>
                        <b>{selectedFeeLabel}</b>
                      </div>
                      <div>
                        <span className="muted">If awarded ({covShort(sc)})</span>
                        <b>
                          {liveFeeNaira !== null
                            ? `${ngn(Math.round((liveFeeNaira * sc.pct) / 100))} covered`
                            : '—'}
                        </b>
                      </div>
                      <div>
                        <span className="muted">Balance payable</span>
                        <b>
                          {liveFeeNaira !== null
                            ? ngn(liveFeeNaira - Math.round((liveFeeNaira * sc.pct) / 100))
                            : '—'}
                        </b>
                      </div>
                    </div>
                  ) : A.type === 'paid' ? (
                    <div className="costbox">
                      <div>
                        <span className="muted">Course fee</span>
                        <b>{selectedFeeLabel}</b>
                      </div>
                    </div>
                  ) : null}

                  {A.type === 'scholarship' ? (
                    <div className="callout" style={{ marginTop: 16 }}>
                      <Icon name="info" />
                      <span>
                        After you submit, we will contact you about the online aptitude test (about
                        45 minutes). You will receive a decision within {scholarshipDecisionDays}{' '}
                        working days.
                      </span>
                    </div>
                  ) : null}
                </>
              )}

              {A.step === 5 && !hasPayRef && (
                <>
                  <h2>Application received</h2>
                  <p className="muted">
                    You’ll need your reference number before you can pay for your course.
                  </p>
                  <MissingReferenceNotice subject="application" />
                </>
              )}

              {A.step === 5 && t && hasPayRef && (
                <>
                  <h2>Pay for your course</h2>
                  <p className="muted">Check your total, then choose how to pay.</p>

                  <div className="costbox">
                    <div>
                      <span className="muted">Programme</span>
                      <b>{t.short}</b>
                    </div>
                    <div>
                      <span className="muted">Course fee</span>
                      <b>{activePayment?.fee || promoData?.fee || selectedFeeLabel}</b>
                    </div>
                    {liveDiscountNaira > 0 && A.disc ? (
                      <div className="disc">
                        <span>Discount ({A.disc.code})</span>
                        <b>−{liveDiscountLabel}</b>
                      </div>
                    ) : null}
                    <div>
                      <span className="muted">Total due</span>
                      <b>{liveTotalDueLabel}</b>
                    </div>
                  </div>

                  <div className="promo">
                    <div className="sub" style={{ margin: '0 0 10px' }}>
                      Have a discount code?
                    </div>
                    {A.disc ? (
                      <div className="promo-ok">
                        <span>
                          <Icon name="badge-check" />
                          <b>{A.disc.code}</b> applied: {A.disc.label}
                        </span>
                        <button
                          type="button"
                          className="linkbtn small"
                          disabled={Boolean(activePayment)}
                          onClick={() => {
                            setPromoData(null);
                            updateField('disc', null);
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="vbox">
                          <input
                            className="inp"
                            id="promo-in"
                            value={promoText}
                            onChange={(e) => setPromoText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleApplyPromo();
                              }
                            }}
                            placeholder="Enter code"
                            autoComplete="off"
                            aria-label="Discount code"
                          />
                          <button
                            type="button"
                            className="btn btn-line"
                            disabled={isValidatingPromo}
                            onClick={handleApplyPromo}
                          >
                            {isValidatingPromo ? (
                              <Spinner size="xs" variant="brand" label="Validating..." />
                            ) : (
                              'Apply'
                            )}
                          </button>
                        </div>
                        {promoErr ? (
                          <span className="emsg" style={{ marginTop: 10 }}>
                            <Icon name="circle-alert" />
                            {promoErr}
                          </span>
                        ) : null}
                      </>
                    )}
                  </div>

                  <div className="sub">Choose how to pay</div>
                  <div className="opts g2">
                    {(
                      [
                        [
                          'online',
                          'Pay online',
                          'Card, bank transfer or USSD through our secure payment gateway.',
                        ],
                        [
                          'transfer',
                          'Bank transfer',
                          'Pay into our account and confirm your payment within the time window.',
                        ],
                      ] as const
                    ).map(([k, h, s]) => (
                      <button
                        key={k}
                        type="button"
                        className={`opt ${A.pay.method === k ? 'on' : ''}`.trim()}
                        disabled={isInitiatingPayment}
                        onClick={() => {
                          if (k === 'transfer') {
                            handleInitiateTransfer();
                          } else {
                            setA((prev) => ({
                              ...prev,
                              pay: { ...prev.pay, method: 'online', state: 'idle' },
                            }));
                          }
                        }}
                      >
                        <span>
                          <b>{h}</b>
                          <span>{s}</span>
                        </span>
                        <span className="rad">
                          {A.pay.method === k ? <Icon name="check" /> : null}
                        </span>
                      </button>
                    ))}
                  </div>

                  <div style={{ marginTop: 20 }}>
                    {A.pay.method === 'online' &&
                      (A.pay.state === 'processing' || isInitiatingPayment ? (
                        <div className="paybox center">
                          <Spinner size="md" variant="brand" label="Preparing secure checkout..." />
                          <b>Connecting to payment gateway…</b>
                          <span className="muted small">Please don’t close this page.</span>
                        </div>
                      ) : A.pay.state === 'verifying' ? (
                        <div className="paybox center">
                          {isVerifyingPayment ? (
                            <Spinner size="md" variant="brand" label="Verifying payment..." />
                          ) : (
                            <div className="okmark" style={{ marginBottom: 4 }}>
                              <Icon name="check" />
                            </div>
                          )}
                          <b>
                            {isVerifyingPayment
                              ? 'Verifying your payment…'
                              : 'Payment submitted — awaiting confirmation'}
                          </b>
                          <span className="muted small" style={{ maxWidth: 460 }}>
                            Reference: <b>{activePayment?.reference || A.pay.ref}</b> · Status:{' '}
                            <b>{activePayment?.status || 'pending'}</b>
                          </span>
                          <div
                            style={{
                              display: 'flex',
                              gap: 10,
                              flexWrap: 'wrap',
                              justifyContent: 'center',
                              marginTop: 10,
                            }}
                          >
                            <button
                              type="button"
                              className="btn btn-brand btn-sm"
                              disabled={isVerifyingPayment}
                              onClick={() => {
                                const refToVerify = activePayment?.reference || A.pay.ref;
                                if (refToVerify && A.email.trim()) {
                                  handleVerifyOnlinePayment(refToVerify, A.email.trim());
                                }
                              }}
                            >
                              {isVerifyingPayment ? 'Verifying...' : 'Verify payment'}
                            </button>
                            <Link className="btn btn-line btn-sm" to="/">
                              Back to home
                            </Link>
                          </div>
                        </div>
                      ) : (
                        <div className="paybox">
                          <div>
                            <b>Secure online payment</b>
                            <p className="muted small">
                              You will complete your payment with Paystack. Your seat is confirmed
                              as soon as it succeeds.
                            </p>
                          </div>
                          <button
                            type="button"
                            className="btn btn-brand"
                            disabled={isInitiatingPayment}
                            onClick={handleInitiateOnline}
                          >
                            <Icon name="lock" />
                            Pay {liveTotalDueLabel} securely
                          </button>
                        </div>
                      ))}

                    {A.pay.method === 'transfer' &&
                      (A.pay.state === 'processing' || isInitiatingPayment ? (
                        <div className="paybox center">
                          <Spinner size="md" variant="brand" label="Generating transfer details..." />
                          <b>Preparing your transfer details…</b>
                          <span className="muted small">Holding your seat for this cohort.</span>
                        </div>
                      ) : A.pay.state === 'expired' ? (
                        <div className="vres bad" style={{ marginTop: 0 }}>
                          <div className="vh">
                            <Icon name="timer" />
                            Your payment window has expired
                          </div>
                          <p>
                            For security, we hold your seat for {paymentWindowMinutes} minutes at a
                            time. Start a new window to get fresh payment details.
                          </p>
                          <div style={{ marginTop: 14 }}>
                            <button
                              type="button"
                              className="btn btn-brand btn-sm"
                              onClick={handleInitiateTransfer}
                            >
                              Start a new payment window
                            </button>
                          </div>
                        </div>
                      ) : A.pay.state === 'verifying' ? (
                        <div className="paybox center">
                          <div className="okmark" style={{ marginBottom: 4 }}>
                            <Icon name="check" />
                          </div>
                          <b>Transfer submitted — awaiting verification</b>
                          <span className="muted small" style={{ maxWidth: 460 }}>
                            You’re all set! We’ve notified admissions for payment{' '}
                            <b>{activePayment?.reference}</b> (narration:{' '}
                            <b>{activePayment?.narration || A.pay.ref}</b>). Once your transfer is
                            confirmed, you’ll receive your receipt and cohort onboarding details by
                            email and WhatsApp.
                          </span>
                          <div
                            style={{
                              display: 'flex',
                              gap: 10,
                              flexWrap: 'wrap',
                              justifyContent: 'center',
                              marginTop: 12,
                            }}
                          >
                            <button
                              type="button"
                              className="btn btn-brand btn-sm"
                              disabled={isCheckingStatus}
                              onClick={async () => {
                                const res = await refetchPaymentStatus();
                                const st = res.data?.status;
                                if (st && !['paid', 'confirmed', 'success'].includes(st)) {
                                  showToast('Still awaiting confirmation from admissions.');
                                }
                              }}
                            >
                              {isCheckingStatus ? (
                                <>
                                  <Spinner size="xs" variant="white" label="Checking..." />
                                  Checking...
                                </>
                              ) : (
                                'Check payment status'
                              )}
                            </button>
                            <Link className="btn btn-line btn-sm" to="/">
                              Back to home
                            </Link>
                          </div>
                        </div>
                      ) : (
                        (() => {
                          const left = Math.max(0, A.pay.deadline - nowMs);
                          const m = Math.floor(left / 60000);
                          const s = Math.floor((left % 60000) / 1000);
                          const bankName = activePayment?.bank?.bank_name?.trim();
                          const accountName = activePayment?.bank?.account_name?.trim();
                          const accountNo = activePayment?.bank?.account_number?.trim();

                          // Show the API's bank details as sent; if any are missing, don't invite a transfer.
                          if (!bankName || !accountName || !accountNo) {
                            return (
                              <div className="vres bad" style={{ marginTop: 0 }} role="alert">
                                <div className="vh">
                                  <Icon name="circle-alert" />
                                  Bank transfer isn’t available right now
                                </div>
                                <p>
                                  We couldn’t load our account details, so please don’t make a
                                  transfer yet. Your application is saved. You can try again, choose{' '}
                                  <b>Pay online</b> above, or contact us on <SupportContacts />.
                                </p>
                                <div style={{ marginTop: 14 }}>
                                  <button
                                    type="button"
                                    className="btn btn-brand btn-sm"
                                    onClick={handleInitiateTransfer}
                                  >
                                    Try again
                                  </button>
                                </div>
                              </div>
                            );
                          }

                          const narration = activePayment?.narration || A.pay.ref;
                          const amountLabel = activePayment?.amount_due || liveTotalDueLabel;
                          const amountCopy =
                            liveTotalDueNaira !== null ? String(liveTotalDueNaira) : undefined;

                          const renderRow = (k: string, v: string, copyVal?: string) => (
                            <div key={k} className="acct-row">
                              <span className="muted">{k}</span>
                              <b>{v}</b>
                              {copyVal ? (
                                <button
                                  type="button"
                                  className="iconbtn sm"
                                  aria-label={`Copy ${k}`}
                                  onClick={() => {
                                    (navigator.clipboard
                                      ? navigator.clipboard.writeText(copyVal)
                                      : Promise.reject()
                                    ).then(
                                      () => showToast('Copied'),
                                      () => showToast('Copy not available. Please type it in.'),
                                    );
                                  }}
                                >
                                  <Icon name="copy" />
                                </button>
                              ) : (
                                <span />
                              )}
                            </div>
                          );

                          return (
                            <div className="paybox">
                              <div className="timer">
                                <span>
                                  <Icon name="timer" />
                                  Complete your transfer within
                                </span>
                                <b
                                  id="ptimer"
                                  className={left < 120000 ? 'low' : ''}
                                >
                                  {pad2(m)}:{pad2(s)}
                                </b>
                              </div>
                              <div className="ap-bar">
                                <i
                                  id="pbar"
                                  style={{
                                    width: `${Math.min(100, (left / (paymentWindowMinutes * 60000)) * 100)}%`,
                                  }}
                                />
                              </div>
                              <div className="acct">
                                {renderRow('Bank', bankName)}
                                {renderRow('Account name', accountName)}
                                {renderRow('Account number', accountNo, accountNo)}
                                {renderRow('Amount', amountLabel, amountCopy)}
                                {renderRow('Narration', narration, narration)}
                              </div>
                              <p className="small muted">
                                Use the narration above so we can match your payment quickly. Your
                                seat is held while the timer runs.
                              </p>
                              <button
                                type="button"
                                className="btn btn-brand"
                                disabled={isMarkingTransfer}
                                onClick={handleMarkTransferMade}
                              >
                                {isMarkingTransfer ? (
                                  <>
                                    <Spinner size="xs" variant="white" label="Submitting..." />
                                    Confirming...
                                  </>
                                ) : (
                                  <>
                                    I’ve made the transfer <Icon name="arrow-right" className="arr" />
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })()
                      ))}
                  </div>
                </>
              )}

              <div className="wnav">
                {A.step > 1 && (A.step < 5 || hasPayRef) ? (
                  <button type="button" className="btn btn-line" onClick={handleBack}>
                    <Icon name="arrow-left" />
                    Back
                  </button>
                ) : (
                  <span />
                )}
                {A.step < 5 ? (
                  <button
                    type="button"
                    className="btn btn-brand"
                    disabled={isSubmitting}
                    onClick={handleNext}
                  >
                    {isSubmitting ? (
                      <>
                        <Spinner size="xs" variant="white" label="Submitting application..." />
                        Submitting...
                      </>
                    ) : (
                      <>
                        {nextLabel} <Icon name="arrow-right" className="arr" />
                      </>
                    )}
                  </button>
                ) : (
                  <span />
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
