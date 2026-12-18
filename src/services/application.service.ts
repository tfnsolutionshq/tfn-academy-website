import { httpClient, ENDPOINTS } from '@/core/api';
import type { ApiApplicationPayload, ApiApplicationResponse } from '@/core/api';

export const applicationService = {
  /**
   * Submit a paid enrolment or scholarship application (`POST /applications`).
   * Uses `multipart/form-data` automatically when an optional supporting `document` file is attached.
   */
  submit: async (
    payload: ApiApplicationPayload,
  ): Promise<ApiApplicationResponse> => {
    const { document, ...rest } = payload;

    if (document instanceof File) {
      const fd = new FormData();
      for (const [key, value] of Object.entries(rest)) {
        if (value === undefined || value === null) continue;
        if (typeof value === 'boolean') {
          fd.append(key, value ? '1' : '0');
        } else {
          fd.append(key, String(value));
        }
      }
      fd.append('document', document);

      return httpClient.postForm<ApiApplicationResponse>(
        ENDPOINTS.applications.submit,
        fd,
      );
    }

    return httpClient.post<ApiApplicationResponse>(
      ENDPOINTS.applications.submit,
      rest,
    );
  },
};
