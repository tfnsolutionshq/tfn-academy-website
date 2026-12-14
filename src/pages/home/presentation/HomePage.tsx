import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { VIDS } from '@/shared/constants/academyData';
import { Icon } from '@/shared/components/ui/Icon';
import {
  BlogCard,
  CertChip,
  CtaBand,
  FaqList,
  Marquee,
  Photo,
  ProgrammeCard,
} from '@/shared/components/ui/Illustrations';
import { useSite } from '@/shared/context/SiteContext';
import {
  mapApiSummaryToTrack,
  useCertificationsQuery,
  useFaqsQuery,
  useHomeQuery,
  useProgrammeCategoriesQuery,
  useProgrammesQuery,
} from '@/hooks/queries';
import {
  BlogCardSkeleton,
  FaqSkeleton,
  ProgrammeCardSkeleton,
  SectionError,
  Skeleton,
  StoryCardSkeleton,
} from '@/shared/components/ui/Loading';
import type { BlogPost, FaqItem, StudentStory, Track } from '@/shared/types/academy';

const AUDIENCE: Array<[title: string, desc: string, idx: number, slot: string]> = [
  [
    'Students and undergraduates',
    'Add a skill employers ask for before you graduate.',
    1,
    'who1',
  ],
  ['Graduates', 'Turn your degree into a portfolio and a clear next step.', 4, 'who2'],
  [
    'Working professionals',
    'Level up in your current role without starting from zero.',
    7,
    'who3',
  ],
  [
    'Career switchers',
    'Move into tech, creative or business work with a structured path.',
    2,
    'who4',
  ],
  ['Founders and business owners', 'Learn to build, market and run your digital business.', 9, 'who5'],
  ['Kids and teenagers', 'Holiday programmes that make digital skills fun and safe.', 10, 'who6'],
];

const START_STEPS: Array<[title: string, desc: string]> = [
  ['Choose a programme', 'Browse the programmes and find your fit.'],
  ['Apply online', 'Share a few details and your preferred programme.'],
  ['Hear from admissions', 'We contact you about upcoming cohorts, dates and next steps.'],
  ['Learn, build and certify', 'Train through hands-on projects and prepare for certification.'],
];

function coverVariant(slug: string): number {
  let sum = 0;
  for (let i = 0; i < slug.length; i++) sum += slug.charCodeAt(i);
  return (sum % 4) + 1;
}

export default function HomePage() {
  const navigate = useNavigate();
  const {
    startApplyNew,
    triggerFinderScroll,
    triggerConsult,
    setVerifyAutoNum,
    vid,
    setVid,
    videos,
    siteName,
    features,
  } = useSite();

  const [homeCat, setHomeCat] = useState('all');
  const [certTab, setCertTab] = useState('all');
  const [certInput, setCertInput] = useState('');
  const certTabsRef = useRef<HTMLDivElement>(null);

  const {
    data: homeData,
    isLoading: isHomeLoading,
    isError: isHomeError,
    refetch: refetchHome,
  } = useHomeQuery();
  const {
    data: apiFaqs,
    isLoading: isFaqsLoading,
    isError: isFaqsError,
    refetch: refetchFaqs,
  } = useFaqsQuery();
  const { data: apiCategories } = useProgrammeCategoriesQuery();
  const { data: allProgrammesPage } = useProgrammesQuery({ per_page: 100 });
  const {
    data: certificationsPage,
    isLoading: isCertsLoading,
    isError: isCertsError,
    refetch: refetchCerts,
  } = useCertificationsQuery({ per_page: 100 });

  const progCount =
    homeData?.stats?.programmes_count ?? allProgrammesPage?.meta?.total ?? null;
  const certCount =
    certificationsPage?.meta?.total ?? homeData?.stats?.certifications_count ?? null;

  const isAllCat = homeCat === 'all';

  const {
    data: categoryProgrammes,
    isLoading: isCategoryLoading,
    isError: isCategoryError,
    refetch: refetchCategoryProgrammes,
  } = useProgrammesQuery(
    { category: homeCat, per_page: 20 },
    { enabled: !isAllCat },
  );

  const homeCategories = useMemo(() => {
    if (!apiCategories) return [];
    return [...apiCategories]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((c) => [c.slug, c.name] as const);
  }, [apiCategories]);

  const faqItems = useMemo<FaqItem[]>(() => {
    if (!apiFaqs) return [];
    return [...apiFaqs]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((f) => [f.question, f.answer]);
  }, [apiFaqs]);

  const featuredList = useMemo<Track[]>(() => {
    if (!homeData?.featured_programmes) return [];
    return homeData.featured_programmes.map(mapApiSummaryToTrack);
  }, [homeData?.featured_programmes]);

  const progList: Track[] = useMemo(() => {
    if (isAllCat) return featuredList;
    if (categoryProgrammes?.data) {
      return categoryProgrammes.data.map(mapApiSummaryToTrack);
    }
    return [];
  }, [categoryProgrammes?.data, featuredList, isAllCat]);

  const storiesList = useMemo<StudentStory[]>(() => {
    if (!homeData?.testimonials) return [];
    return homeData.testimonials.map((t) => ({
      n: t.student_name,
      s: t.programme_slug,
      p: (t.sort_order - 1) % 13,
      q: t.quote,
      r: t.programme_label,
    }));
  }, [homeData?.testimonials]);

  const blogList = useMemo<BlogPost[]>(() => {
    if (!homeData?.latest_blog_posts) return [];
    return homeData.latest_blog_posts.map((b) => ({
      slug: b.slug,
      t: b.title,
      cat: b.category?.name || 'General',
      read: b.read_time_label || `${b.read_time} min read`,
      ic: b.cover_icon || 'compass',
      v: coverVariant(b.slug),
      ex: b.excerpt,
      body: [],
      coverUrl: b.cover_url,
      authorName: b.author_name,
    }));
  }, [homeData?.latest_blog_posts]);

  const certProgrammeTabs = useMemo<Array<readonly [string, string]>>(() => {
    if (allProgrammesPage?.data && allProgrammesPage.data.length > 0) {
      return allProgrammesPage.data.map((p) => [p.slug, p.short_name] as const);
    }
    if (certificationsPage?.data && certificationsPage.data.length > 0) {
      const seen = new Map<string, string>();
      for (const c of certificationsPage.data) {
        for (const p of c.programmes || []) {
          if (!seen.has(p.slug)) seen.set(p.slug, p.name);
        }
      }
      return Array.from(seen.entries());
    }
    return [];
  }, [allProgrammesPage?.data, certificationsPage?.data]);

  const selectedCertProgName = useMemo(() => {
    if (certTab === 'all') return null;
    const found = certProgrammeTabs.find(([slug]) => slug === certTab);
    return found ? found[1] : null;
  }, [certProgrammeTabs, certTab]);

  const certList = useMemo<string[]>(() => {
    if (!certificationsPage?.data) return [];
    const items =
      certTab === 'all'
        ? certificationsPage.data
        : certificationsPage.data.filter((c) =>
            c.programmes?.some((p) => p.slug === certTab),
          );
    return items.map((c) => c.name);
  }, [certTab, certificationsPage?.data]);

  const activeVid = VIDS.find((x) => x.id === vid) || VIDS[0];
  const activeVidSrc = videos[activeVid.id];

  const handleCertTabClick = (id: string, btn: HTMLButtonElement) => {
    setCertTab(id);
    btn.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  };

  const handleVerifyHome = () => {
    setVerifyAutoNum(certInput);
    navigate('/verify');
  };

  const isProgSectionLoading =
    (isAllCat && isHomeLoading && !homeData) ||
    (!isAllCat && isCategoryLoading && !categoryProgrammes);
  const isProgSectionError =
    (isAllCat && isHomeError && !homeData) ||
    (!isAllCat && isCategoryError && !categoryProgrammes);

  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div>
            <h1>Learn the skills the world is hiring for.</h1>
            <p className="lede">
              {siteName} trains young Nigerians in in-demand tech, creative and business skills,
              through hands-on projects and globally recognised certifications.
            </p>
            <div className="hero-cta">
              <Link className="btn btn-brand" to="/apply" onClick={startApplyNew}>
                Apply now <Icon name="arrow-right" className="arr" />
              </Link>
              <Link className="btn btn-line" to="/programmes">
                Explore programmes
              </Link>
            </div>
            <div className="checks">
              <span>
                <Icon name="check" />
                No experience needed to start
              </span>
              <span>
                <Icon name="check" />
                Project-based learning
              </span>
              <span>
                <Icon name="check" />
                In-person and hybrid
              </span>
            </div>
          </div>

          <div className="mosaic">
            <Photo slot="hero1" idx={0} className="a arch" />
            <Photo slot="hero2" idx={3} className="b round" />
            <div className="c">
              <Icon name="graduation-cap" />
              <div>
                <b>{progCount ?? '…'}</b>
                <br />
                <span>programmes across tech, creative and business</span>
              </div>
            </div>
            <div className="float">
              <Icon name="hammer" />
              <div>
                <b>Hands-on projects</b>
                <span>in every programme</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="strip">
        <div className="wrap">
          <div className="s">
            <Icon name="layers" />
            <div>
              <b>{progCount !== null ? `${progCount} programmes` : 'Programmes'}</b>
              <span>Tech, creative and business</span>
            </div>
          </div>
          <div className="s">
            <Icon name="hammer" />
            <div>
              <b>Learn by building</b>
              <span>Real projects, not just theory</span>
            </div>
          </div>
          <div className="s">
            <Icon name="award" />
            <div>
              <b>Certification-ready</b>
              <span>Prepare for global exams</span>
            </div>
          </div>
          <div className="s">
            <Icon name="map-pin" />
            <div>
              <b>In-person and hybrid</b>
              <span>Virtual learning coming soon</span>
            </div>
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <div className="head row">
            <div style={{ maxWidth: 640 }}>
              <h2>Choose your programme</h2>
              <p>
                Each programme is a complete course on its own. Pick the one that matches where you
                want to go.
              </p>
            </div>
            <Link className="tlink" to="/programmes">
              See all{progCount !== null ? ` ${progCount}` : ''} programmes{' '}
              <Icon name="arrow-right" />
            </Link>
          </div>

          <div className="tabs-scroll" id="hcats">
            {([['all', 'Featured'], ...homeCategories] as const).map(([id, n]) => (
              <button
                key={id}
                type="button"
                className={`chip ${homeCat === id ? 'on' : ''}`.trim()}
                onClick={() => setHomeCat(id)}
              >
                {n}
              </button>
            ))}
          </div>

          <div id="hp">
            {isProgSectionLoading ? (
              <div className="pgrid">
                <ProgrammeCardSkeleton />
                <ProgrammeCardSkeleton />
                <ProgrammeCardSkeleton />
                <ProgrammeCardSkeleton />
                <ProgrammeCardSkeleton />
                <ProgrammeCardSkeleton />
              </div>
            ) : isProgSectionError ? (
              <SectionError
                title="Couldn’t load programmes"
                message="We couldn’t fetch the programmes right now. Please check your connection and try again."
                onRetry={() => {
                  if (isAllCat) void refetchHome();
                  else void refetchCategoryProgrammes();
                }}
              />
            ) : (
              <div className="pgrid">
                {progList.map((t) => (
                  <ProgrammeCard key={t.slug} track={t} />
                ))}
                {isAllCat ? (
                  <>
                    <Link
                      className="pcard help"
                      to="/programmes"
                      onClick={() => triggerFinderScroll()}
                    >
                      <div className="pbody">
                        <h3>Not sure where to start?</h3>
                        <p>
                          Answer two quick questions and we’ll suggest programmes that suit you.
                        </p>
                        <span className="go">
                          Help me choose <Icon name="arrow-right" />
                        </span>
                      </div>
                    </Link>
                    <Link className="pcard alt" to="/contact">
                      <div className="pbody">
                        <h3>Have a question first?</h3>
                        <p>Talk to admissions about programmes, requirements and your goals.</p>
                        <span className="go">
                          Contact us <Icon name="arrow-right" />
                        </span>
                      </div>
                    </Link>
                  </>
                ) : (
                  <Link className="pcard more" to="/programmes">
                    <div className="pbody">
                      <h3>See every programme</h3>
                      <p>
                        Browse all{progCount !== null ? ` ${progCount}` : ''} programmes across tech,
                        creative and business.
                      </p>
                      <span className="go">
                        Browse all <Icon name="arrow-right" />
                      </span>
                    </div>
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="sec on-night">
        <div className="wrap split">
          <Photo slot="why" idx={2} className="arch" />
          <div>
            <div className="head" style={{ marginBottom: 32 }}>
              <h2>Training built around what employers and clients need</h2>
            </div>
            <div className="pts">
              <div className="pt">
                <Icon name="hammer" />
                <div>
                  <h3>Build real projects</h3>
                  <p>
                    Every programme is practical. You finish with a portfolio of work and a
                    capstone you can show to employers or clients.
                  </p>
                </div>
              </div>
              <div className="pt">
                <Icon name="globe" />
                <div>
                  <h3>Globally relevant curriculum</h3>
                  <p>
                    Our content follows international job markets and certification standards, so
                    you can compete for remote roles and freelance work.
                  </p>
                </div>
              </div>
              <div className="pt">
                <Icon name="award" />
                <div>
                  <h3>Certification-ready</h3>
                  <p>
                    Each programme maps to recognised certifications and prepares you to sit them.
                  </p>
                </div>
              </div>
              <div className="pt">
                <Icon name="message-circle" />
                <div>
                  <h3>Work-ready soft skills</h3>
                  <p>
                    Communication, teamwork, client handling, presenting and interview readiness
                    are built into the training.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="sec on-mist">
        <div className="wrap">
          <div className="head">
            <h2>See life at TFN</h2>
            <p>Tour the hub, step inside a training session and hear from our students.</p>
          </div>
          <div className="vgrid" id="vwrap">
            <div className="vplayer">
              {activeVidSrc ? (
                <video controls playsInline preload="metadata" src={activeVidSrc} />
              ) : (
                <>
                  <Photo slot={`vid-${activeVid.id}`} idx={0} />
                  <div className="vov">
                    <div className="vt">
                      <b>{activeVid.t}</b>
                      <span>{activeVid.d}</span>
                    </div>
                  </div>
                </>
              )}
            </div>
            <div className="vlist">
              {VIDS.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  className={`vitem ${x.id === vid ? 'on' : ''}`.trim()}
                  onClick={() => setVid(x.id)}
                >
                  <span className="vi">
                    <Icon name={x.ic} />
                  </span>
                  <span>
                    <b>{x.t}</b>
                    <span className="s">{x.d}</span>
                  </span>
                  <Icon name="chevron-right" />
                </button>
              ))}
              {features.hub ? (
                <Link className="tlink" to="/hub" style={{ alignSelf: 'flex-start', marginTop: 8 }}>
                  Explore the TFN Hub <Icon name="arrow-right" />
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <section className="sec" style={{ overflow: 'hidden' }}>
        <div className="wrap">
          <div className="head">
            <h2>Built for anyone ready to learn</h2>
            <p>
              Whether you are in school, between jobs, running a business or still in primary or
              secondary school, there is a place for you.
            </p>
          </div>
        </div>
        <Marquee
          durationSec={55}
          label={`Who ${siteName} is for`}
          items={AUDIENCE.filter(([, , , s]) => features.kids || s !== 'who6').map(([h, p, i, s]) => (
            <div key={s} className="wcard">
              <Photo slot={s} idx={i} className="rsq" />
              <h3>{h}</h3>
              <p>{p}</p>
            </div>
          ))}
        />
      </section>

      {features.kids ? (
        <section className="sec-sm">
          <div className="wrap">
            <div className="kidsband">
              <div className="t">
                <span
                  className="pill lt"
                  style={{ background: 'rgba(11,18,48,.14)', color: 'inherit' }}
                >
                  Kids & Teens
                </span>
                <h2>Holiday programmes for children and teenagers</h2>
                <p>
                  Coding, creativity, AI and digital safety, taught in a friendly way during school
                  holidays.
                </p>
                <Link className="btn btn-dark" to="/kids">
                  Explore holiday programmes <Icon name="arrow-right" className="arr" />
                </Link>
              </div>
              <div className="kp">
                <Photo slot="kidsband1" idx={10} />
                <Photo slot="kidsband2" idx={11} />
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <section className="sec on-mist">
        <div className="wrap">
          <div className="head">
            <h2>How to get started</h2>
            <p>Four simple steps from choosing a programme to your first day of training.</p>
          </div>
          <div className="steps">
            {START_STEPS.map(([h, p], i) => (
              <div key={h} className="step">
                <div className="n">{i + 1}</div>
                <div>
                  <h3>{h}</h3>
                  <p>{p}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <div className="head">
            <h2>Prepare for globally recognised certifications</h2>
            <p>Choose a programme to see the certifications it prepares you for.</p>
          </div>
          {isCertsError && !certificationsPage ? (
            <SectionError
              title="Couldn’t load certifications"
              message="We couldn’t fetch the certifications list right now."
              onRetry={() => void refetchCerts()}
            />
          ) : (
            <>
              <div className="tabs-scroll" id="certtabs" ref={certTabsRef}>
                {([['all', 'All'], ...certProgrammeTabs] as const).map(([id, n]) => (
                  <button
                    key={id}
                    type="button"
                    className={`chip ${certTab === id ? 'on' : ''}`.trim()}
                    onClick={(e) => handleCertTabClick(id, e.currentTarget)}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <div id="certbox">
                <div className="certs">
                  {isCertsLoading && !certificationsPage ? (
                    Array.from({ length: 10 }).map((_, idx) => (
                      <Skeleton
                        key={idx}
                        width={idx % 2 === 0 ? '260px' : '210px'}
                        height="42px"
                        radius="999px"
                      />
                    ))
                  ) : certList.length > 0 ? (
                    certList.map((c) => <CertChip key={c} cert={c} />)
                  ) : (
                    <span className="muted small">
                      No certifications listed for this programme yet.
                    </span>
                  )}
                </div>
                {certTab !== 'all' && selectedCertProgName ? (
                  <div className="certnote">
                    <span className="muted">
                      Certifications you can prepare for in {selectedCertProgName}.
                    </span>
                    <Link className="tlink" to={`/programmes/${certTab}`}>
                      View programme <Icon name="arrow-right" />
                    </Link>
                  </div>
                ) : certCount !== null && progCount !== null ? (
                  <div className="certnote">
                    <span className="muted">
                      {certCount} certifications across {progCount} programmes. Pick a
                      programme above to see its certifications.
                    </span>
                  </div>
                ) : null}
              </div>
            </>
          )}
        </div>
      </section>

      <section className="sec on-mist" style={{ overflow: 'hidden' }}>
        <div className="wrap">
          <div className="head">
            <h2>Hear from our students</h2>
            <p>Real projects, real progress. Here is what learners say about their experience.</p>
          </div>
          {isHomeLoading && !homeData ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20 }}>
              <StoryCardSkeleton />
              <StoryCardSkeleton />
              <StoryCardSkeleton />
            </div>
          ) : isHomeError && !homeData ? (
            <SectionError
              title="Couldn’t load student stories"
              message="We couldn’t load testimonials right now."
              onRetry={() => void refetchHome()}
            />
          ) : storiesList.length === 0 ? (
            <p className="muted">Student stories will appear here soon.</p>
          ) : null}
        </div>
        {storiesList.length > 0 ? (
          <Marquee
            durationSec={75}
            label="Student stories"
            items={storiesList.map((s, i) => (
              <div key={`${s.n}-${i}`} className="story">
                <Icon name="quote" className="q" />
                <blockquote>“{s.q}”</blockquote>
                <div className="who">
                  <Photo slot={`story-${i}`} idx={s.p} />
                  <div>
                    <b>{s.n}</b>
                    <span className="s">{s.r}</span>
                  </div>
                </div>
              </div>
            ))}
          />
        ) : null}
      </section>

      <section className="sec">
        <div
          className="wrap duo"
          style={!features.talent ? { gridTemplateColumns: 'minmax(0, 680px)', justifyContent: 'center' } : undefined}
        >
          {features.talent ? (
            <div className="tcard navy">
              <h2>Hire trained talent for your next project</h2>
              <p>
                Meet graduates trained through real projects across tech, creative and business.
                Request a consultation and we will help you find the right fit.
              </p>
              <div className="minis">
                {[0, 1, 2, 3].map((i) => (
                  <Photo key={i} slot={`mini${i}`} idx={[4, 1, 7, 6][i]} />
                ))}
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 8 }}>
                <Link className="btn btn-accent" to="/hire-talents">
                  Browse talent <Icon name="arrow-right" className="arr" />
                </Link>
                <Link
                  className="btn btn-line-w"
                  to="/hire-talents"
                  onClick={() => triggerConsult('')}
                >
                  Request a consultation
                </Link>
              </div>
            </div>
          ) : null}

          <div className="tcard light">
            <Icon name="badge-check" className="tbadge" />
            <h2>Verify a certificate</h2>
            <p className="muted">
              Enter a certificate number to confirm it was issued by {siteName}.
            </p>
            <div className="vbox">
              <input
                className="inp"
                id="vh-in"
                placeholder="e.g. TFN-CERT-0001"
                aria-label="Certificate number"
                value={certInput}
                onChange={(e) => setCertInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleVerifyHome();
                  }
                }}
              />
              <button type="button" className="btn btn-brand" onClick={handleVerifyHome}>
                Verify
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="sec-sm on-mist">
        <div className="wrap">
          <div className="head row">
            <div style={{ maxWidth: 640 }}>
              <h2>From the TFN blog</h2>
              <p>Career advice, study tips and industry insights.</p>
            </div>
            <Link className="tlink" to="/blog">
              Read the blog <Icon name="arrow-right" />
            </Link>
          </div>
          {isHomeLoading && !homeData ? (
            <div className="blogs">
              <BlogCardSkeleton />
              <BlogCardSkeleton />
              <BlogCardSkeleton />
            </div>
          ) : isHomeError && !homeData ? (
            <SectionError
              title="Couldn’t load latest articles"
              message="We couldn’t fetch recent blog posts right now."
              onRetry={() => void refetchHome()}
            />
          ) : blogList.length > 0 ? (
            <div className="blogs">
              {blogList.map((b) => (
                <BlogCard key={b.slug} post={b} />
              ))}
            </div>
          ) : (
            <p className="muted">New articles will appear here soon.</p>
          )}
        </div>
      </section>

      <section className="sec">
        <div className="wrap faqwrap">
          <div>
            <h2>Questions people ask first</h2>
            <p className="lede" style={{ marginTop: 14, fontSize: '1.05rem' }}>
              Can’t find your answer? <Link to="/contact">Ask admissions</Link>.
            </p>
          </div>
          {isFaqsLoading && !apiFaqs ? (
            <FaqSkeleton rows={6} />
          ) : isFaqsError && !apiFaqs ? (
            <SectionError
              compact
              title="Couldn’t load FAQs"
              message="We couldn’t load frequently asked questions right now."
              onRetry={() => void refetchFaqs()}
            />
          ) : (
            <FaqList items={faqItems} />
          )}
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
