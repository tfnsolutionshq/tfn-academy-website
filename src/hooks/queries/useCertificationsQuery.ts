import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query';
import { certificationService } from '@/services/certification.service';
import type {
  ApiCertification,
  ApiCertificationListParams,
  PaginatedResponse,
} from '@/core/api';

/**
 * Fetch certifications (`GET /certifications`)
 */
export function useCertificationsQuery(
  params?: ApiCertificationListParams,
  options?: { enabled?: boolean },
) {
  return useQuery<PaginatedResponse<ApiCertification>>({
    queryKey: queryKeys.certifications.list(params as Record<string, unknown>),
    queryFn: () => certificationService.getCertifications(params),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
    enabled: options?.enabled ?? true,
  });
}
