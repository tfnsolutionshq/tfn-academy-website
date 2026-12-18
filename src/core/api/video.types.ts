/**
 * Types for Video Showcase Endpoints:
 * - GET /videos
 * - GET /videos/:id
 */

export interface ApiVideo {
  id: string;
  title: string;
  category: string | null;
  icon: string | null;
  description: string | null;
  video_url: string;
  thumbnail_url?: string | null;
  published_at?: string | null;
}

export interface ApiVideoListParams {
  category?: string;
  page?: number;
  per_page?: number;
}
