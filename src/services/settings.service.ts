import { httpClient, ENDPOINTS } from '@/core/api';
import type { ApiPublicSettings } from '@/core/api';

export const settingsService = {
  /**
   * Fetch public website settings, feature flags, profile, and branding (`GET /settings/public`)
   */
  getPublicSettings: async (): Promise<ApiPublicSettings> => {
    return httpClient.get<ApiPublicSettings>(ENDPOINTS.settings.public);
  },
};
