import { useMutation } from '@tanstack/react-query';
import { applicationService } from '@/services/application.service';
import { waitlistService } from '@/services/waitlist.service';
import type {
  ApiApplicationPayload,
  ApiApplicationResponse,
  ApiError,
  ApiWaitlistPayload,
  ApiWaitlistResponse,
} from '@/core/api';

/**
 * Mutation hook to submit a paid enrolment or scholarship application (`POST /applications`)
 */
export function useSubmitApplicationMutation() {
  return useMutation<ApiApplicationResponse, ApiError, ApiApplicationPayload>({
    mutationFn: applicationService.submit,
  });
}

/** Mutation hook to join a programme waitlist (`POST /applicant/waitlist`) */
export function useJoinWaitlistMutation() {
  return useMutation<ApiWaitlistResponse, ApiError, ApiWaitlistPayload>({
    mutationFn: waitlistService.join,
  });
}
