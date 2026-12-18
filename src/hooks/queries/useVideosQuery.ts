import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query';
import { videoService } from '@/services/video.service';
import type { ApiVideo, ApiVideoListParams, PaginatedResponse } from '@/core/api';

/**
 * Fetch published videos (`GET /videos`)
 */
export function useVideosQuery(params?: ApiVideoListParams, options?: { enabled?: boolean }) {
  return useQuery<PaginatedResponse<ApiVideo>>({
    queryKey: queryKeys.videos.list(params as Record<string, unknown>),
    queryFn: () => videoService.getVideos(params),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Fetch a single video's details (`GET /videos/:id`)
 */
export function useVideoDetailQuery(id: string | null | undefined) {
  return useQuery<ApiVideo>({
    queryKey: queryKeys.videos.detail(id ?? ''),
    queryFn: () => videoService.getVideoDetail(id!),
    staleTime: 5 * 60 * 1000,
    enabled: Boolean(id),
  });
}
