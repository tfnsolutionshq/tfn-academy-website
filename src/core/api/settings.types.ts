export interface ApiPublicFeatures {
  hub: boolean;
  corporate: boolean;
  kids: boolean;
  talent: boolean;
  careers: boolean;
}

export interface ApiPublicProfile {
  name: string;
  domain: string | null;
  currency: string;
  timezone: string;
}

export interface ApiPublicBranding {
  logo_url: string | null;
  primary_color: string | null;
  secondary_color: string | null;
}

export interface ApiPublicSettings {
  contact_email: string;
  contact_phone: string;
  course_fee_kobo: number;
  course_fee: string;
  currency: string;
  hub_address: string;
  payment_window_minutes: number;
  scholarship_decision_working_days: number;
  whatsapp_support_number: string;
  features: ApiPublicFeatures;
  profile: ApiPublicProfile;
  branding: ApiPublicBranding;
}
