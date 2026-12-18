import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { ApiPublicFeatures } from '@/core/api';
import { Icon } from '@/shared/components/ui/Icon';
import { Skeleton } from '@/shared/components/ui/Loading';
import { useTheme } from '@/shared/context/ThemeContext';
import { useSite } from '@/shared/context/SiteContext';
import { useProgrammeCategoriesQuery, useProgrammesQuery } from '@/hooks/queries';

const BASE_ACAD_LINKS: Array<
  [path: string, icon: string, title: string, sub: string, feature?: keyof ApiPublicFeatures]
> = [
  ['/about', 'info', 'About', 'Who we are'],
  ['/admissions', 'clipboard-check', 'Admission', 'How to join and what you need'],
  ['/kids', 'smile', 'Kids & Teens', 'Holiday programmes', 'kids'],
  ['/scholarship', 'award', 'Scholarship', 'Scholarships and grants'],
  ['/careers', 'briefcase', 'Careers', 'Join the TFN team', 'careers'],
  ['/blog', 'newspaper', 'Our Blog', 'Advice and insights'],
  ['/verify', 'badge-check', 'Verify certificate', 'Confirm a certificate number'],
];

export function Header() {
  const { pathname } = useLocation();
  const { theme, toggleTheme } = useTheme();
  const { startApplyNew, siteName, siteMark, logoUrl, features } = useSite();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerProg, setDrawerProg] = useState(false);
  const [drawerAcad, setDrawerAcad] = useState(false);
  const [menuClosed, setMenuClosed] = useState(false);

  const { data: apiCategories, isLoading: isCatsLoading } = useProgrammeCategoriesQuery();
  const { data: apiProgrammesPage, isLoading: isProgsLoading } = useProgrammesQuery({
    per_page: 100,
  });

  const acadLinks = useMemo(
    () => BASE_ACAD_LINKS.filter(([, , , , feat]) => !feat || features[feat]),
    [features],
  );

  const navCategories = useMemo(() => {
    if (!apiCategories) return [];
    return [...apiCategories].sort((a, b) => a.sort_order - b.sort_order);
  }, [apiCategories]);

  const navProgrammes = useMemo(() => apiProgrammesPage?.data || [], [apiProgrammesPage?.data]);
  const totalProgrammes = apiProgrammesPage?.meta?.total ?? navProgrammes.length;

  const closeMenus = () => {
    setMenuClosed(true);
    setDrawerOpen(false);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  useEffect(() => {
    setDrawerOpen(false);
    setMenuClosed(true);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, [pathname]);

  const dark = theme === 'dark';
  const inAcad =
    ['/about', '/admissions', '/kids', '/scholarship', '/careers', '/blog', '/verify'].includes(
      pathname,
    ) || pathname.startsWith('/blog/');

  const isOn = (path: string) => {
    if (path === '/programmes') {
      return pathname === '/programmes' || pathname.startsWith('/programmes/') ? 'on' : '';
    }
    return pathname === path ? 'on' : '';
  };

  return (
    <header className="topbar">
      <div className="wrap nav">
        <Link className="brand" to="/" aria-label={`${siteName} home`}>
          {logoUrl ? (
            <img src={logoUrl} alt={siteName} className="brand-logo" />
          ) : (
            <span className="mark">{siteMark}</span>
          )}
          {siteName}
        </Link>

        <nav className="navlinks" aria-label="Main">
          <div
            className="has-mega"
            onMouseEnter={() => setMenuClosed(false)}
            onMouseLeave={() => setMenuClosed(false)}
          >
            <Link
              className={`nl ${isOn('/programmes')}`.trim()}
              to="/programmes"
              onClick={closeMenus}
            >
              Programmes <Icon name="chevron-down" />
            </Link>
            <div
              className="mega"
              style={
                menuClosed
                  ? { opacity: 0, visibility: 'hidden', pointerEvents: 'none' }
                  : undefined
              }
            >
              <div className="wrap">
                {isCatsLoading || isProgsLoading ? (
                  <div className="mega-grid" aria-hidden="true">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <div key={idx} style={{ display: 'grid', gap: 10 }}>
                        <Skeleton width="65%" height="16px" radius="4px" />
                        <Skeleton width="85%" height="14px" radius="4px" />
                        <Skeleton width="75%" height="14px" radius="4px" />
                        <Skeleton width="80%" height="14px" radius="4px" />
                      </div>
                    ))}
                  </div>
                ) : navCategories.length > 0 && navProgrammes.length > 0 ? (
                  <div className="mega-grid">
                    {navCategories.map((c) => {
                      const items = navProgrammes.filter((t) => t.category === c.slug);
                      if (!items.length) return null;
                      return (
                        <div key={c.slug}>
                          <h4>{c.name}</h4>
                          <ul>
                            {items.map((t) => (
                              <li key={t.slug}>
                                <Link to={`/programmes/${t.slug}`} onClick={closeMenus}>
                                  <Icon name={t.icon || 'blocks'} />
                                  {t.short_name}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="muted small" style={{ padding: '8px 0' }}>
                    Explore all available courses on the programmes page.
                  </p>
                )}
                <div className="mega-foot">
                  <Link className="tlink" to="/programmes" onClick={closeMenus}>
                    Browse all{totalProgrammes ? ` ${totalProgrammes}` : ''} programmes{' '}
                    <Icon name="arrow-right" />
                  </Link>
                  {features.kids ? (
                    <Link className="tlink" to="/kids" onClick={closeMenus}>
                      Kids & Teens holiday programmes <Icon name="arrow-right" />
                    </Link>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          <div
            className="has-menu"
            onMouseEnter={() => setMenuClosed(false)}
            onMouseLeave={() => setMenuClosed(false)}
          >
            <Link
              className={`nl ${inAcad ? 'on' : ''}`.trim()}
              to="/about"
              onClick={closeMenus}
            >
              Academy <Icon name="chevron-down" />
            </Link>
            <div
              className="menu-pop"
              style={
                menuClosed
                  ? { opacity: 0, visibility: 'hidden', pointerEvents: 'none' }
                  : undefined
              }
            >
              {acadLinks.map(([path, icon, title, sub]) => (
                <Link key={path} to={path} onClick={closeMenus}>
                  <Icon name={icon} />
                  <span>
                    <b>{title}</b>
                    <span className="s">{sub}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>

          {features.corporate ? (
            <Link to="/corporate-training" className={isOn('/corporate-training')}>
              Corporate Training
            </Link>
          ) : null}
          {features.talent ? (
            <Link to="/hire-talents" className={isOn('/hire-talents')}>
              Hire Talents
            </Link>
          ) : null}
          {features.hub ? (
            <Link to="/hub" className={isOn('/hub')}>
              Hub
            </Link>
          ) : null}
          <Link to="/contact" className={isOn('/contact')}>
            Contact
          </Link>
        </nav>

        <div className="nav-right">
          <button
            type="button"
            className="iconbtn"
            onClick={toggleTheme}
            aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            <Icon name={dark ? 'sun' : 'moon'} />
          </button>
          <Link className="btn btn-brand btn-sm" to="/apply" onClick={startApplyNew}>
            Apply now
          </Link>
        </div>

        <button
          type="button"
          className="menu-btn"
          onClick={() => setDrawerOpen((prev) => !prev)}
          aria-label="Menu"
          aria-expanded={drawerOpen}
        >
          <Icon name={drawerOpen ? 'x' : 'menu'} />
        </button>
      </div>

      <div className={`drawer ${drawerOpen ? 'open' : ''}`.trim()}>
        <button
          type="button"
          className="dl"
          onClick={() => setDrawerProg((prev) => !prev)}
          aria-expanded={drawerProg}
        >
          Programmes <Icon name="chevron-down" />
        </button>
        {drawerProg && (
          <>
            {navCategories.map((c) => {
              const items = navProgrammes.filter((t) => t.category === c.slug);
              if (!items.length) return null;
              return (
                <div key={c.slug} style={{ display: 'contents' }}>
                  <div className="gh">{c.name}</div>
                  {items.map((t) => (
                    <Link
                      key={t.slug}
                      className="sub-l"
                      to={`/programmes/${t.slug}`}
                      onClick={closeMenus}
                    >
                      <Icon name={t.icon || 'blocks'} />
                      {t.short_name}
                    </Link>
                  ))}
                </div>
              );
            })}
            <Link className="sub-l" to="/programmes" onClick={closeMenus}>
              <b>Browse all{totalProgrammes ? ` ${totalProgrammes}` : ''} programmes</b>
            </Link>
          </>
        )}

        <button
          type="button"
          className="dl"
          onClick={() => setDrawerAcad((prev) => !prev)}
          aria-expanded={drawerAcad}
        >
          Academy <Icon name="chevron-down" />
        </button>
        {drawerAcad &&
          acadLinks.map(([path, icon, title]) => (
            <Link key={path} className="sub-l" to={path} onClick={closeMenus}>
              <Icon name={icon} />
              {title}
            </Link>
          ))}

        {features.corporate ? (
          <Link to="/corporate-training" onClick={closeMenus}>
            Corporate Training
          </Link>
        ) : null}
        {features.talent ? (
          <Link to="/hire-talents" onClick={closeMenus}>
            Hire Talents
          </Link>
        ) : null}
        {features.hub ? (
          <Link to="/hub" onClick={closeMenus}>
            Hub
          </Link>
        ) : null}
        <Link to="/contact" onClick={closeMenus}>
          Contact
        </Link>

        <button type="button" className="dl" onClick={toggleTheme}>
          {dark ? 'Light theme' : 'Dark theme'} <Icon name={dark ? 'sun' : 'moon'} />
        </button>

        <Link className="btn btn-brand" to="/apply" onClick={startApplyNew}>
          Apply now
        </Link>
      </div>
    </header>
  );
}
