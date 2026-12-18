import { httpClient, ENDPOINTS } from '@/core/api';
import type { ApiWaitlistPayload, ApiWaitlistResponse } from '@/core/api';

export const waitlistService = {
  /** Join a programme's waitlist (`POST /applicant/waitlist`). */
  join: async (payload: ApiWaitlistPayload): Promise<ApiWaitlistResponse> =>
    httpClient.post<ApiWaitlistResponse>(ENDPOINTS.waitlist.join, payload),
};
