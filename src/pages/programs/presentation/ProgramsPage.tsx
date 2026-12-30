import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { INTERESTS, TECHQ } from '@/shared/constants/academyData';
import { Icon } from '@/shared/components/ui/Icon';
import { CtaBand, ProgrammeCard } from '@/shared/components/ui/Illustrations';
import { ProgrammeCardSkeleton, SectionError, Spinner } from '@/shared/components/ui/Loading';
import { useSite } from '@/shared/context/SiteContext';
import {
  mapApiSummaryToTrack,
  useProgrammeCategoriesQuery,
  useProgrammesQuery,
  useRecommendProgrammesMutation,
} from '@/hooks/queries';
import type { Track } from '@/shared/types/academy';

/** Map UI finder interest keys to backend recommendation interest slugs */
const INTEREST_TO_API_SLUG: Record<string, string> = {
  build: 'software',
  systems: 'infra',
  data: 'data',
  create: 'creative',
  grow: 'creative',
  lead: 'business',
  sell: 'business',
  support: 'business',
};

export default function ProgramsPage() {
  const { finderScrollKey } = useSite();
  const [a1, setA1] = useState<string | null>(null);
  const [a2, setA2] = useState<string | null>(null);
  const [pcat, setPcat] = useState('all');
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(q.trim()), 250);
    return () => clearTimeout(timer);
  }, [q]);

  const { data: apiCategories } = useProgrammeCategoriesQuery();
  const {
    data: apiProgrammesPage,
    isLoading: isProgrammesLoading,
    isFetching: isProgrammesFetching,
    isError: isProgrammesError,
    refetch: refetchProgrammes,
  } = useProgrammesQuery({
    category: pcat !== 'all' ? pcat : undefined,
    q: debouncedQ || undefined,
    per_page: 50,
  });

  const {
    mutate: fetchRecommendations,
    reset: resetRecommendations,
    data: apiRecommendations,
    isPending: isRecommending,
    isError: isRecommendError,
  } = useRecommendProgrammesMutation();

  useEffect(() => {
    if (finderScrollKey > 0) {
      const timer = setTimeout(() => {
        const f = document.getElementById('finder');
        if (f) f.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [finderScrollKey]);

  const triggerRecommend = (nextA1: string | null, nextA2: string | null) => {
    if (nextA1 && nextA2) {
      const interestSlug = INTEREST_TO_API_SLUG[nextA1] || nextA1;
      fetchRecommendations({
        interest: interestSlug,
        technical_level: Number(nextA2),
      });
    } else {
      resetRecommendations();
    }
  };

  const handleSelectInterest = (v: string) => {
    setA1(v);
    triggerRecommend(v, a2);
  };

  const handleSelectTech = (v: string) => {
    setA2(v);
    triggerRecommend(a1, v);
  };

  const handleResetFinder = () => {
    setA1(null);
    setA2(null);
    resetRecommendations();
  };

  const categories = useMemo(() => {
    if (!apiCategories) return [];
    return [...apiCategories]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((c) => [c.slug, c.name] as const);
  }, [apiCategories]);

  const recommendedTracks = useMemo<Track[]>(() => {
    if (!apiRecommendations) return [];
    return [...apiRecommendations]
      .sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))
      .slice(0, 3)
      .map(mapApiSummaryToTrack);
  }, [apiRecommendations]);

  const displayedProgrammes = useMemo<Track[]>(() => {
    if (!apiProgrammesPage?.data) return [];
    return apiProgrammesPage.data.map(mapApiSummaryToTrack);
  }, [apiProgrammesPage]);

  const totalCount = useMemo(() => {
    if (apiCategories && apiCategories.length > 0) {
      const sum = apiCategories.reduce((acc, c) => acc + (c.programmes_count || 0), 0);
      if (sum > 0) return sum;
    }
    if (pcat === 'all' && !debouncedQ && apiProgrammesPage?.meta?.total !== undefined) {
      return apiProgrammesPage.meta.total;
    }
    return apiProgrammesPage?.meta?.total ?? null;
  }, [apiCategories, apiProgrammesPage?.meta?.total, debouncedQ, pcat]);

  return (
    <>
      <section className="phead">
        <div className="wrap">
          <div className="crumbs">
            <Link to="/">Home</Link>
            <Icon name="chevron-down" />
            <span>Programmes</span>
          </div>
          <h1>
            {totalCount !== null ? `${totalCount} programmes. ` : ''}Pick your path.
          </h1>
          <p className="lede">
            Every programme is a complete course on its own, with hands-on projects, soft skills
            and certification prep built in.
          </p>
        </div>
      </section>

      <section>
        <div className="wrap">
          <div className="finder" id="finder">
            <div className="fq">
              <h2>Not sure where to start?</h2>
              <span className="small muted">1. What interests you most?</span>
              <div className="chips">
                {INTERESTS.map(([v, l]) => (
                  <button
                    key={v}
                    type="button"
                    className={`chip ${a1 === v ? 'on' : ''}`.trim()}
                    onClick={() => handleSelectInterest(v)}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <span className="small muted" style={{ marginTop: 6 }}>
                2. How technical do you want your work to be?
              </span>
              <div className="chips">
                {TECHQ.map(([v, l]) => (
                  <button
                    key={v}
                    type="button"
                    className={`chip ${a2 === v ? 'on' : ''}`.trim()}
                    onClick={() => handleSelectTech(v)}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>

            {!a1 || !a2 ? (
              <div className="match">
                <p className="muted">
                  {!a1
                    ? 'Choose what interests you and how technical you want to be, and we’ll suggest where to start.'
                    : 'One more question to go.'}
                </p>
              </div>
            ) : isRecommending || (!apiRecommendations && !isRecommendError) ? (
              <div className="match" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Spinner size="sm" variant="brand" label="Finding best matches..." />
                <span className="muted">Finding your best matches...</span>
              </div>
            ) : isRecommendError ? (
              <div className="match">
                <p className="muted">We couldn’t fetch recommendations right now.</p>
                <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                  <button
                    type="button"
                    className="btn btn-brand btn-sm"
                    onClick={() => triggerRecommend(a1, a2)}
                  >
                    Try again
                  </button>
                  <button type="button" className="btn btn-line btn-sm" onClick={handleResetFinder}>
                    Start over
                  </button>
                </div>
              </div>
            ) : (
              <div className="match">
                {recommendedTracks.map((t, i) => (
                  <Link key={t.slug} className="m" to={`/programmes/${t.slug}`}>
                    <Icon name={t.ic} className="t" />
                    <span>
                      {i === 0 ? <span className="top">Best match</span> : null}
                      <b>{t.short}</b>
                      <span className="s">{t.line}</span>
                    </span>
                  </Link>
                ))}
                <div>
                  <button
                    type="button"
                    className="btn btn-line btn-sm"
                    onClick={handleResetFinder}
                  >
                    Start over
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="toolbar">
            <div className="tabs-scroll" id="pcats" style={{ margin: 0, paddingBottom: 2 }}>
              {([['all', 'All'], ...categories] as const).map(([id, n]) => (
                <button
                  key={id}
                  type="button"
                  className={`chip ${pcat === id ? 'on' : ''}`.trim()}
                  onClick={() => setPcat(id)}
                >
                  {n}
                </button>
              ))}
            </div>
            <label className="search">
              <Icon name="search" />
              <input
                id="q"
                type="search"
                placeholder="Search by name or tool, e.g. Python"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Search programmes"
              />
            </label>
          </div>

          <h2 className="sr-only">All programmes</h2>
          <div id="plist">
            {isProgrammesLoading && !apiProgrammesPage ? (
              <div className="pgrid">
                <ProgrammeCardSkeleton />
                <ProgrammeCardSkeleton />
                <ProgrammeCardSkeleton />
                <ProgrammeCardSkeleton />
                <ProgrammeCardSkeleton />
                <ProgrammeCardSkeleton />
              </div>
            ) : isProgrammesError && !apiProgrammesPage ? (
              <SectionError
                title="Couldn’t load programmes"
                message="Please check your internet connection and try again."
                onRetry={() => void refetchProgrammes()}
              />
            ) : !displayedProgrammes.length ? (
              <div className="empty">
                <h3>{q ? `No programme matches “${q}”` : 'No programmes found'}</h3>
                <p>
                  {q
                    ? 'Try a tool name like React, AWS or Excel, or clear the search.'
                    : 'No programmes are available in this category yet.'}
                </p>
                {q || pcat !== 'all' ? (
                  <p style={{ marginTop: 18 }}>
                    <button
                      type="button"
                      className="btn btn-line btn-sm"
                      onClick={() => {
                        setQ('');
                        setPcat('all');
                      }}
                    >
                      Reset filters
                    </button>
                  </p>
                ) : null}
              </div>
            ) : (
              <>
                <p
                  className="muted small"
                  style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}
                >
                  <span>
                    Showing {displayedProgrammes.length}
                    {totalCount !== null ? ` of ${totalCount}` : ''} programmes
                  </span>
                  {isProgrammesFetching && <Spinner size="xs" variant="muted" label="Updating..." />}
                </p>
                <div className="pgrid">
                  {displayedProgrammes.map((t) => (
                    <ProgrammeCard key={t.slug} track={t} />
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="sec-sm">
        <div className="wrap">
          <CtaBand />
        </div>
      </section>
    </>
  );
}
