import { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useSite } from '@/shared/context/SiteContext';
import { useProgrammesQuery } from '@/hooks/queries';

export function Footer({ mcta }: { mcta: boolean }) {
  const { pathname } = useLocation();
  const {
    startApplyNew,
    startApplyProg,
    siteName,
    siteMark,
    logoUrl,
    features,
    contactEmail,
    contactPhone,
    contactPhoneDisplay,
    hubAddress,
  } = useSite();
  const isProgDetail =
    pathname.startsWith('/programmes/') && pathname.length > '/programmes/'.length;
  const progSlug = isProgDetail ? pathname.slice('/programmes/'.length) : '';

  const { data: apiProgrammesPage } = useProgrammesQuery({ per_page: 100 });

  const footerProgs = useMemo(() => {
    const all = apiProgrammesPage?.data || [];
    const featured = all.filter((p) => p.is_featured);
    return (featured.length >= 4 ? featured : all).slice(0, 8);
  }, [apiProgrammesPage?.data]);

  const totalCount = apiProgrammesPage?.meta?.total ?? apiProgrammesPage?.data?.length ?? 0;

  return (
    <>
      <footer>
        <div className="wrap">
          <div className="foot">
            <div>
              <Link className="brand" to="/">
                {logoUrl ? (
                  <img src={logoUrl} alt={siteName} className="brand-logo" />
                ) : (
                  <span className="mark">{siteMark}</span>
                )}
                {siteName}
              </Link>
              <p className="small" style={{ marginTop: 18, maxWidth: '34ch' }}>
                Practical tech, creative and business training for young Nigerians. A subsidiary of
                TFN Solutions.
              </p>
              <p className="small" style={{ marginTop: 14 }}>
                In-person and hybrid. Virtual learning coming soon.
              </p>
            </div>

            <div>
              <h4>Programmes</h4>
              <ul>
                {footerProgs.map((p) => (
                  <li key={p.slug}>
                    <Link to={`/programmes/${p.slug}`}>{p.short_name}</Link>
                  </li>
                ))}
                <li>
                  <Link to="/programmes">
                    <b>All{totalCount ? ` ${totalCount}` : ''} programmes</b>
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4>Academy</h4>
              <ul>
                <li>
                  <Link to="/about">About</Link>
                </li>
                <li>
                  <Link to="/admissions">Admission</Link>
                </li>
                {features.kids ? (
                  <li>
                    <Link to="/kids">Kids & Teens</Link>
                  </li>
                ) : null}
                <li>
                  <Link to="/scholarship">Scholarship</Link>
                </li>
                {features.corporate ? (
                  <li>
                    <Link to="/corporate-training">Corporate Training</Link>
                  </li>
                ) : null}
                {features.careers ? (
                  <li>
                    <Link to="/careers">Careers</Link>
                  </li>
                ) : null}
                <li>
                  <Link to="/blog">Our Blog</Link>
                </li>
                <li>
                  <Link to="/verify">Verify certificate</Link>
                </li>
                {features.talent ? (
                  <li>
                    <Link to="/hire-talents">Hire Talents</Link>
                  </li>
                ) : null}
                {features.hub ? (
                  <li>
                    <Link to="/hub">TFN Hub</Link>
                  </li>
                ) : null}
                <li>
                  <Link to="/apply" onClick={startApplyNew}>
                    Apply now
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4>Get in touch</h4>
              <ul>
                <li>
                  <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
                </li>
                <li>
                  <a href={`tel:${contactPhone}`}>{contactPhoneDisplay}</a>
                </li>
                <li>{hubAddress}</li>
                <li className="small" style={{ color: '#A9B4D6' }}>
                  Virtual: coming soon
                </li>
                <li>
                  <Link to="/contact">Contact us</Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="legal">
            <span>© TurboFlux Network Solutions Ltd. All rights reserved.</span>
            <span>A subsidiary of TFN Solutions.</span>
          </div>
        </div>
      </footer>

      {mcta && (
        <div className="mcta">
          <Link
            className="btn btn-brand"
            to="/apply"
            onClick={() => {
              if (isProgDetail && progSlug) startApplyProg(progSlug);
              else startApplyNew();
            }}
          >
            Apply now
          </Link>
          <Link className="btn btn-line" to="/programmes">
            Programmes
          </Link>
        </div>
      )}
    </>
  );
}
