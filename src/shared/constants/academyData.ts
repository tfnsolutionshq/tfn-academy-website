/**
 * Pure UI constants, validation patterns, and static editorial steps for TFN Academy.
 * All dynamic records (programmes, categories, certifications, scholarships, talent,
 * blog posts, career roles, hub spaces/prices, kids, corporate, testimonials, FAQs,
 * and promo codes) come strictly from the backend API.
 */
import type { StepTuple } from '@/shared/types/academy';

export type ApplicationKind = 'paid' | 'waitlist' | 'scholarship';

// Set a type to true to let people apply for it again (Apply form and Scholarship page).
export const OPEN_TYPES: Record<ApplicationKind, boolean> = {
  paid: false,
  waitlist: true,
  scholarship: false,
};

export const HUB_ADDRESS =
  'Office B31, 4th Floor, Awka Trade Centre Complex, Plot 71 Emeka Anyaoku Boulevard, Aroma Junction, 420110, Awka';

export const PAY_WINDOW_MINUTES = 30;
export const PAY_WINDOW_MIN = PAY_WINDOW_MINUTES;

/**
 * Cohort WhatsApp group invite.
 * TODO before launch: replace this dummy link with the real invite (set to '' to hide the button).
 */
export const WHATSAPP_COHORT_LINK: string = 'https://chat.whatsapp.com/TFN-cohort-invite-link';
export const WHATSAPP_LINK = WHATSAPP_COHORT_LINK;

/**
 * WhatsApp community for people on the waitlist (set to '' to hide the button).
 */
export const WHATSAPP_WAITLIST_LINK: string =
  'https://chat.whatsapp.com/HzG9vuFTIVSH66WxozGndO';

export const WHATSAPP_SUPPORT_NUMBER = '2347120033922';
export const WA_NUMBER = WHATSAPP_SUPPORT_NUMBER;

/** The 36 states and the FCT. The backend checks these names, so keep the spelling in step with it. */
export const STATES: string[] = [
  'Abia',
  'Abuja (FCT)',
  'Adamawa',
  'Akwa Ibom',
  'Anambra',
  'Bauchi',
  'Bayelsa',
  'Benue',
  'Borno',
  'Cross River',
  'Delta',
  'Ebonyi',
  'Edo',
  'Ekiti',
  'Enugu',
  'Gombe',
  'Imo',
  'Jigawa',
  'Kaduna',
  'Kano',
  'Katsina',
  'Kebbi',
  'Kogi',
  'Kwara',
  'Lagos',
  'Nasarawa',
  'Niger',
  'Ogun',
  'Ondo',
  'Osun',
  'Oyo',
  'Plateau',
  'Rivers',
  'Sokoto',
  'Taraba',
  'Yobe',
  'Zamfara',
  'Outside Nigeria',
];

export const NG_PHONE_REGEX = /^(\+234|234|0)[789][01]\d{8}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const FINDER_INTERESTS: [string, string][] = [
  ['build', 'Building websites and apps'],
  ['systems', 'Keeping systems running and secure'],
  ['data', 'Working with data and AI'],
  ['create', 'Designing and creating content'],
  ['grow', 'Marketing and growing brands'],
  ['lead', 'Leading products and projects'],
  ['sell', 'Selling and building partnerships'],
  ['support', 'Organising and supporting teams'],
];
export const INTERESTS = FINDER_INTERESTS;

export const FINDER_TECH_QUESTIONS: [string, string][] = [
  ['2', 'Very hands-on technical: code, servers or security'],
  ['1', 'A mix of technical and people skills'],
  ['0', 'Mostly creative or people-focused'],
];
export const TECHQ = FINDER_TECH_QUESTIONS;

export const CONSULTATION_BUDGETS: string[] = [
  'Under NGN 100,000',
  'NGN 100,000 to 300,000',
  'NGN 300,000 to 700,000',
  'NGN 700,000 to 1,500,000',
  'Above NGN 1,500,000',
  'To be discussed',
];
export const BUDGETS = CONSULTATION_BUDGETS;

export const SCHOLARSHIP_PERKS: [icon: string, label: string][] = [
  ['award', 'Up to 100% tuition covered'],
  ['hammer', 'Real-world projects'],
  ['users', 'Career mentorship'],
  ['badge-check', 'Industry certificate'],
  ['briefcase', 'Job placement support'],
];
export const SCHOL_PERKS = SCHOLARSHIP_PERKS;

export const SCHOLARSHIP_STEPS: StepTuple[] = [
  ['Choose a track', 'Select the course you want to apply for.'],
  ['Fill in your application', 'Complete the scholarship application form.'],
  ['Assessment', 'Sit our online aptitude test. It takes about 45 minutes.'],
  ['Decision', 'Receive your scholarship decision within 5 working days.'],
];
export const SCHOL_STEPS = SCHOLARSHIP_STEPS;
