import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from '@/core/api';
import { Icon } from '@/shared/components/ui/Icon';
import { BlogCard, BlogCover } from '@/shared/components/ui/Illustrations';
import { GlobalLoading, SectionError } from '@/shared/components/ui/Loading';
import { useSite } from '@/shared/context/SiteContext';
import { blogPostMeta, staticPageMeta } from '@/shared/seo/pageMeta';
import { usePageMeta } from '@/shared/seo/usePageMeta';
import {
  mapApiBlogDetailToPost,
  mapApiBlogSummaryToPost,
  useBlogPostDetailQuery,
} from '@/hooks/queries';

export default function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const { startApplyNew, siteName } = useSite();

  const {
    data: apiDetail,
    isLoading: isDetailLoading,
    isError: isDetailError,
    error: detailError,
    refetch: refetchDetail,
  } = useBlogPostDetailQuery(slug);

  const b = useMemo(() => {
    if (!apiDetail) return undefined;
    return mapApiBlogDetailToPost(apiDetail);
  }, [apiDetail]);

  const isMissing = detailError instanceof ApiError && detailError.status === 404;
  usePageMeta(
    apiDetail
      ? blogPostMeta(apiDetail, siteName)
      : isMissing
        ? staticPageMeta(`/blog/${slug}`, siteName)
        : undefined,
  );

  const more = useMemo(() => {
    if (!apiDetail?.related_posts) return [];
    return apiDetail.related_posts.slice(0, 3).map(mapApiBlogSummaryToPost);
  }, [apiDetail?.related_posts]);

  if (isDetailLoading && !b) {
    return <GlobalLoading message="Loading article..." />;
  }

  if (isDetailError || !b) {
    return (
      <section className="sec">
        <div className="wrap" style={{ maxWidth: 680 }}>
          {isMissing ? (
            <div className="empty">
              <h1>Article not found</h1>
              <p>This article may have been moved or unpublished.</p>
              <p style={{ marginTop: 18 }}>
                <Link className="btn btn-brand btn-sm" to="/blog">
                  Back to the blog
                </Link>
              </p>
            </div>
          ) : (
            <SectionError
              title="Couldn’t load article"
              message="Please check your internet connection and try again."
              onRetry={() => void refetchDetail()}
            />
          )}
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="phead">
        <div className="wrap">
          <div className="article">
            <div className="crumbs">
              <Link to="/">Home</Link>
              <Icon name="chevron-down" />
              <Link to="/blog">Blog</Link>
              <Icon name="chevron-down" />
              <span>{b.cat}</span>
            </div>
            <div className="bmeta">
              <span className="pill ac">{b.cat}</span>
              <span>{b.read}</span>
              <span>By {b.authorName || `the ${siteName} team`}</span>
            </div>
            <h1>{b.t}</h1>
            <p className="lede">{b.ex}</p>
            <BlogCover post={b} extraClass="cover" />

            {b.body.map(([k, v], idx) => {
              if (k === 'p') return <p key={idx}>{v as string}</p>;
              if (k === 'h') return <h2 key={idx}>{v as string}</h2>;
              return (
                <ul key={idx}>
                  {(v as string[]).map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              );
            })}

            <div className="callout">
              <Icon name="graduation-cap" />
              <span>
                Ready to put this into practice? <Link to="/programmes">Explore our programmes</Link>{' '}
                or{' '}
                <Link to="/apply" onClick={startApplyNew}>
                  apply now
                </Link>
                .
              </span>
            </div>
          </div>
        </div>
      </section>

      {more.length > 0 ? (
        <section className="sec-sm on-mist">
          <div className="wrap">
            <h2 style={{ fontSize: '1.9rem', marginBottom: 28 }}>Keep reading</h2>
            <div className="blogs">
              {more.map((post) => (
                <BlogCard key={post.slug} post={post} />
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
