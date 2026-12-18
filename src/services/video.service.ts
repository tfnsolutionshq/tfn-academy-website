import { httpClient, ENDPOINTS } from '@/core/api';
import type { ApiVideo, ApiVideoListParams, PaginatedResponse } from '@/core/api';

function buildQueryString(params?: ApiVideoListParams): string {
  if (!params) return '';
  const search = new URLSearchParams();
  if (params.category && params.category !== 'all') {
    search.set('category', params.category);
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

export const videoService = {
  /**
   * Fetch paginated & filterable videos list (`GET /videos`)
   */
  getVideos: async (params?: ApiVideoListParams): Promise<PaginatedResponse<ApiVideo>> => {
    const qs = buildQueryString(params);
    return httpClient.getRaw<PaginatedResponse<ApiVideo>>(`${ENDPOINTS.videos.list}${qs}`);
  },

  /**
   * Fetch single video detail (`GET /videos/:id`)
   */
  getVideoDetail: async (id: string): Promise<ApiVideo> => {
    return httpClient.get<ApiVideo>(ENDPOINTS.videos.detail(id));
  },
};
