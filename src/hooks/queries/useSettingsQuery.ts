import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query';
import { settingsService } from '@/services/settings.service';
import type { ApiPublicSettings } from '@/core/api';

const SETTINGS_CACHE_KEY = 'tfn-public-settings';

export function readCachedPublicSettings(): ApiPublicSettings | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = window.localStorage.getItem(SETTINGS_CACHE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as ApiPublicSettings;
    return parsed && typeof parsed === 'object' ? parsed : undefined;
  } catch {
    return undefined;
  }
}

export function writeCachedPublicSettings(settings: ApiPublicSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Fetch public platform settings (`GET /settings/public`).
 * Hydrates immediately from the last-known cached settings to eliminate initial brand/colour flash,
 * while always revalidating against the live API on mount so CMS updates take effect immediately.
 */
export function usePublicSettingsQuery() {
  return useQuery<ApiPublicSettings>({
    queryKey: queryKeys.settings.public,
    queryFn: async () => {
      const fresh = await settingsService.getPublicSettings();
      writeCachedPublicSettings(fresh);
      return fresh;
    },
    placeholderData: readCachedPublicSettings,
    staleTime: 0,
    refetchOnMount: 'always',
  });
}
