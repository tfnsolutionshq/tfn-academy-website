import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query';
import { settingsService } from '@/services/settings.service';
import type { ApiPublicSettings } from '@/core/api';

/**
 * Fetch public platform settings (`GET /settings/public`)
 */
export function usePublicSettingsQuery() {
  return useQuery<ApiPublicSettings>({
    queryKey: queryKeys.settings.public,
    queryFn: settingsService.getPublicSettings,
    staleTime: 5 * 60 * 1000,
  });
}
