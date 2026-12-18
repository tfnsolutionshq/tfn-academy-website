import { httpClient, ENDPOINTS } from '@/core/api';
import type {
  ApiCertification,
  ApiCertificationListParams,
  PaginatedResponse,
} from '@/core/api';

function buildQueryString(params?: ApiCertificationListParams): string {
  if (!params) return '';
  const search = new URLSearchParams();
  if (params.programme && params.programme !== 'all') {
    search.set('programme', params.programme);
  }
  if (params.page && params.page >= 1) {
    search.set('page', String(params.page));
  }
  if (params.per_page && params.per_page >= 1) {
    search.set('per_page', String(params.per_page));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export const certificationService = {
  /**
   * Fetch paginated & filterable certifications list (`GET /certifications`)
   */
  getCertifications: async (
    params?: ApiCertificationListParams,
  ): Promise<PaginatedResponse<ApiCertification>> => {
    const qs = buildQueryString(params);
    return httpClient.getRaw<PaginatedResponse<ApiCertification>>(
      `${ENDPOINTS.certifications.list}${qs}`,
    );
  },
};
