import { GlobalLoading } from './Loading';

export function PageLoader() {
  return <GlobalLoading message="Loading page..." />;
}

export {
  AppPreloader,
  PagePreloader,
  GlobalLoading,
  Spinner,
  Skeleton,
  SkeletonText,
  ProgrammeCardSkeleton,
  BlogCardSkeleton,
} from './Loading';
