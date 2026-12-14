import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '@/shared/components/ui/Icon';
import {
  CtaBand,
  CustomDropdown,
  FaqList,
  Photo,
} from '@/shared/components/ui/Illustrations';
import { FaqSkeleton, SectionError, Skeleton, SkeletonText } from '@/shared/components/ui/Loading';
import { useSite } from '@/shared/context/SiteContext';
import {
  mapApiDetailToTrack,
  useFaqsQuery,
  useProgrammeCategoriesQuery,
  useProgrammeDetailQuery,
  useProgrammesQuery,
} from '@/hooks/queries';
import type { FaqItem } from '@/shared/types/academy';

const ADM_CHIPS: Array<[id: string, label: string]> = [
  ['adm-who', 'Who can apply'],
  ['adm-learn', 'How you’ll learn'],
  ['needs', 'What you need'],
  ['adm-tools', 'Tools by programme'],
  ['adm-how', 'How admission works'],
  ['adm-faq', 'Questions'],
];

const ADM_STEPS: Array<[title: string, desc: string]> = [
  ['Apply online', 'Choose your programme and complete your details, or apply for a scholarship.'],
  [
    'Application review',
    'Review your application, then pay the standard course fee online or by bank transfer.',
  ],
  [
    'Join your cohort',
    'Receive your link to the cohort WhatsApp community and your onboarding details.',
  ],
  ['Get set up and start', 'Install your tools and begin training.'],
];

export default function AdmissionsPage() {
  const { startApplyNew, features } = useSite();
  const [toolSlug, setToolSlug] = useState('');

  const {
    data: apiFaqs,
    isLoading: isFaqsLoading,
    isError: isFaqsError,
    refetch: refetchFaqs,
  } = useFaqsQuery();
  const { data: apiCategories } = useProgrammeCategoriesQuery();
  const {
    data: apiProgrammesPage,
    isLoading: isProgsLoading,
    isError: isProgsError,
    refetch: refetchProgs,
  } = useProgrammesQuery({ per_page: 100 });

  useEffect(() => {
    if (!toolSlug && apiProgrammesPage?.data && apiProgrammesPage.data.length > 0) {
      setToolSlug(apiProgrammesPage.data[0].slug);
    }
  }, [apiProgrammesPage?.data, toolSlug]);

  const {
    data: apiToolDetail,
    isLoading: isToolDetailLoading,
    isError: isToolDetailError,
    refetch: refetchToolDetail,
  } = useProgrammeDetailQuery(toolSlug || undefined);

  const faqItems = useMemo<FaqItem[]>(() => {
    if (!apiFaqs) return [];
    return [...apiFaqs]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((f) => [f.question, f.answer]);
  }, [apiFaqs]);

  const categoryNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of apiCategories || []) {
      map[c.slug] = c.name;
    }
    return map;
  }, [apiCategories]);

  const progOpts = useMemo(
    () =>
      (apiProgrammesPage?.data || []).map((t) => ({
        v: t.slug,
        l: t.short_name,
        ic: t.icon || 'blocks',
        g: categoryNameMap[t.category] || t.category,
      })),
    [apiProgrammesPage?.data, categoryNameMap],
  );

  const toolSummary = useMemo(
    () => (apiProgrammesPage?.data || []).find((p) => p.slug === toolSlug),
    [apiProgrammesPage?.data, toolSlug],
  );

  const toolDetail = useMemo(
    () => (apiToolDetail ? mapApiDetailToTrack(apiToolDetail) : null),
    [apiToolDetail],
  );

  return (
    <>
      <section className="phead">
        <div className="wrap about-split short">
          <div>
            <div className="crumbs">
              <Link to="/">Home</Link>
              <Icon name="chevron-down" />
              <Link to="/about">Academy</Link>
              <Icon name="chevron-down" />
              <span>Admission</span>
            </div>
            <h1 style={{ maxWidth: '15ch' }}>Everything you need before you apply.</h1>
            <p className="lede">
              Who can join, how you will learn, what to have ready and what happens after you
              apply.
            </p>
            <div className="hero-cta" style={{ marginTop: 28 }}>
              <Link className="btn btn-brand" to="/apply" onClick={startApplyNew}>
                Apply now <Icon name="arrow-right" className="arr" />
              </Link>
              <Link className="btn btn-line" to="/scholarship">
                View scholarships
              </Link>
            </div>
          </div>
          <Photo slot="adm" idx={9} className="arch" />
        </div>
      </section>

      <section className="strip">
        <div className="wrap">
          <div className="s">
            <Icon name="sparkles" />
            <div>
              <b>No experience needed</b>
              <span>Beginner stages start from scratch</span>
            </div>
          </div>
          <div className="s">
            <Icon name="smile" />
            <div>
              <b>No minimum age</b>
              <span>{features.kids ? 'Plus Kids & Teens programmes' : 'Open to all ages'}</span>
            </div>
          </div>
          <div className="s">
            <Icon name="map-pin" />
            <div>
              <b>In-person and hybrid</b>
              <span>Virtual learning coming soon</span>
            </div>
          </div>
          <div className="s">
            <Icon name="award" />
            <div>
              <b>Scholarships available</b>
              <span>Up to 100% of tuition</span>
            </div>
          </div>
        </div>
      </section>

      <div className="wrap">
        <div className="tabs-scroll adm-nav">
          {ADM_CHIPS.map(([id, n]) => (
            <button
              key={id}
              type="button"
              className="chip"
              onClick={() => {
                const el = document.getElementById(id);
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      <section className="sec" id="adm-who">
        <div className="wrap">
          <div className="head">
            <h2>Who can apply</h2>
            <p>If you are curious and ready to put in the effort, there is a place for you.</p>
          </div>
          <div className="reqs">
            <div className="req">
              <Icon name="sparkles" />
              <div>
                <b>Beginners</b>
                <p>No experience needed. Basic computer skills are enough to start.</p>
              </div>
            </div>
            <div className="req">
              <Icon name="zap" />
              <div>
                <b>Learners with experience</b>
                <p>
                  Already have the basics, a related certification or hands-on experience? You can
                  begin at an advanced stage.
                </p>
              </div>
            </div>
            {features.kids ? (
              <div className="req">
                <Icon name="smile" />
                <div>
                  <b>Children and teenagers</b>
                  <p>
                    There is no minimum age. Younger learners join our holiday programmes.{' '}
                    <Link to="/kids">See Kids & Teens</Link>.
                  </p>
                </div>
              </div>
            ) : null}
            <div className="req">
              <Icon name="briefcase" />
              <div>
                <b>Professionals and business owners</b>
                <p>
                  Upgrade your skills or learn to run parts of your business yourself.
                  {features.corporate ? (
                    <>
                      {' '}
                      Organisations can also book{' '}
                      <Link to="/corporate-training">corporate training</Link>.
                    </>
                  ) : null}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="sec on-mist" id="adm-learn">
        <div className="wrap">
          <div className="head">
            <h2>How you’ll learn</h2>
            <p>Classes are in person and hybrid. Online and virtual learning is coming soon.</p>
          </div>
          <div className="fmt">
            <div className="fmtc">
              <Icon name="users" />
              <h3>In person</h3>
              <p>Learn alongside classmates at TFN Hub in Awka, with hands-on support.</p>
            </div>
            <div className="fmtc">
              <Icon name="laptop" />
              <h3>Hybrid</h3>
              <p>Combine in-person sessions with online learning and project work at home.</p>
            </div>
            <div className="fmtc soon">
              <Icon name="globe" />
              <h3>Online and virtual</h3>
              <p>Coming soon. We will announce when virtual classes open.</p>
              <span className="pill ac" style={{ marginTop: 12 }}>
                Coming soon
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="sec" id="needs">
        <div className="wrap">
          <div className="head">
            <h2>What you need</h2>
            <p>
              The academy provides lab computers for in-class work, while your own projects are
              completed on your personal setup.
            </p>
          </div>
          <div className="reqs">
            <div className="req">
              <Icon name="laptop" />
              <div>
                <b>Laptop</b>
                <p>
                  Core i5 or Ryzen 5 (8th gen or newer), 8GB RAM (16GB recommended), 256GB SSD,
                  webcam and microphone.
                </p>
              </div>
            </div>
            <div className="req">
              <Icon name="wifi" />
              <div>
                <b>Internet</b>
                <p>
                  A stable connection of 10 Mbps or more, with enough monthly data for online
                  learning.
                </p>
              </div>
            </div>
            <div className="req">
              <Icon name="battery-charging" />
              <div>
                <b>Power backup</b>
                <p>A UPS, inverter or power bank, so outages never cost you a deadline.</p>
              </div>
            </div>
            <div className="req">
              <Icon name="wrench" />
              <div>
                <b>Software and accounts</b>
                <p>
                  Google Chrome, VS Code, Git, Zoom or Google Meet, plus Google and GitHub
                  accounts. Creative and business programmes use their own free tools.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="sec on-mist" id="adm-tools">
        <div className="wrap">
          <div className="head">
            <h2>Tools by programme</h2>
            <p>
              Choose a programme to see the tools you will use and what to have ready. Nearly all
              are free.
            </p>
          </div>

          {isProgsError && !apiProgrammesPage ? (
            <SectionError
              title="Couldn’t load programmes"
              message="We couldn’t load programme tools right now."
              onRetry={() => void refetchProgs()}
            />
          ) : (
            <div className="toolsel">
              <div className="panel" style={{ padding: 28 }}>
                <div className="fld">
                  <label htmlFor="dd-adm.tool">Programme</label>
                  {isProgsLoading && !apiProgrammesPage ? (
                    <Skeleton height="48px" radius="12px" />
                  ) : (
                    <CustomDropdown
                      id="adm.tool"
                      value={toolSlug}
                      onChange={setToolSlug}
                      options={progOpts}
                      placeholder="Select a programme"
                    />
                  )}
                </div>
                {toolDetail?.line || toolSummary?.tagline ? (
                  <p className="muted small" style={{ marginTop: 14 }}>
                    {toolDetail?.line || toolSummary?.tagline}
                  </p>
                ) : null}
                {toolSlug ? (
                  <p style={{ marginTop: 18 }}>
                    <Link className="tlink" to={`/programmes/${toolSlug}`}>
                      View full programme <Icon name="arrow-right" />
                    </Link>
                  </p>
                ) : null}
              </div>

              <div className="panel" style={{ padding: 28, display: 'grid', gap: 18 }}>
                {isToolDetailLoading || (isProgsLoading && !toolSlug) ? (
                  <>
                    <div style={{ display: 'grid', gap: 10 }}>
                      <Skeleton width="180px" height="20px" radius="6px" />
                      <SkeletonText lines={2} lastLineWidth="80%" />
                    </div>
                    <Skeleton height="64px" radius="14px" />
                  </>
                ) : isToolDetailError ? (
                  <SectionError
                    compact
                    title="Couldn’t load tools"
                    message="We couldn’t load requirements for this programme."
                    onRetry={() => void refetchToolDetail()}
                  />
                ) : toolDetail ? (
                  <>
                    <div>
                      <h3 style={{ fontSize: '1.1rem', marginBottom: 8 }}>Tools and accounts</h3>
                      <p className="muted">{toolDetail.tools || 'Standard free learning tools.'}</p>
                    </div>
                    {toolDetail.levels.map((l) => (
                      <div key={l.kind} className="callout">
                        <Icon name={l.kind === 'Advanced' ? 'zap' : 'check'} />
                        <span>
                          <b>{l.kind === 'Single course' ? 'Who it’s for' : l.kind}:</b> {l.pre}
                        </span>
                      </div>
                    ))}
                  </>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="sec on-night" id="adm-how">
        <div className="wrap">
          <div className="head">
            <h2>How admission works</h2>
            <p>From your application to your first day, in four clear steps.</p>
          </div>
          <div className="steps">
            {ADM_STEPS.map(([h, p], i) => (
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

      <section className="sec" id="adm-faq">
        <div className="wrap faqwrap">
          <div>
            <h2>Frequently asked questions</h2>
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
