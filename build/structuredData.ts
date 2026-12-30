import { SITE_NAME, SITE_URL } from '../src/shared/seo/pageMeta.ts';

// Schema.org labels that tell Google what a page is about: the academy, a course or an article.

type Schema = Record<string, unknown>;

export interface AcademyContact {
  contact_email?: string;
  contact_phone?: string;
  hub_address?: string;
}

const ACADEMY_ID = `${SITE_URL}/#academy`;

const academyRef: Schema = {
  '@type': 'EducationalOrganization',
  '@id': ACADEMY_ID,
  name: SITE_NAME,
  url: `${SITE_URL}/`,
};

const withContext = (...graph: Schema[]): Schema => ({
  '@context': 'https://schema.org',
  '@graph': graph,
});

const breadcrumbs = (...trail: Array<[name: string, path: string]>): Schema => ({
  '@type': 'BreadcrumbList',
  itemListElement: trail.map(([name, path], i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name,
    item: `${SITE_URL}${path}`,
  })),
});

export function academySchema(contact: AcademyContact, description: string): Schema {
  return withContext(
    {
      ...academyRef,
      description,
      logo: `${SITE_URL}/favicon.svg`,
      parentOrganization: { '@type': 'Organization', name: 'TFN Solutions' },
      ...(contact.contact_email ? { email: contact.contact_email } : {}),
      ...(contact.contact_phone ? { telephone: contact.contact_phone } : {}),
      ...(contact.hub_address
        ? {
            address: {
              '@type': 'PostalAddress',
              streetAddress: contact.hub_address,
              addressLocality: 'Awka',
              addressRegion: 'Anambra State',
              addressCountry: 'NG',
            },
          }
        : {}),
    },
    { '@type': 'WebSite', name: SITE_NAME, url: `${SITE_URL}/`, publisher: { '@id': ACADEMY_ID } },
  );
}

export function courseSchema(course: { name: string; description: string; path: string }): Schema {
  return withContext(
    {
      '@type': 'Course',
      name: course.name,
      description: course.description,
      url: `${SITE_URL}${course.path}`,
      provider: academyRef,
    },
    breadcrumbs(['Home', '/'], ['Programmes', '/programmes'], [course.name, course.path]),
  );
}

export function articleSchema(article: {
  title: string;
  description: string;
  path: string;
  image: string;
  author: string | null;
  publishedAt: string | null;
}): Schema {
  const author = article.author?.trim();
  return withContext(
    {
      '@type': 'BlogPosting',
      headline: article.title,
      description: article.description,
      image: article.image,
      mainEntityOfPage: `${SITE_URL}${article.path}`,
      ...(article.publishedAt ? { datePublished: article.publishedAt } : {}),
      // Team bylines such as "TFN Academy Editorial" are the organisation, not a person.
      author:
        author && !author.startsWith(SITE_NAME) ? { '@type': 'Person', name: author } : academyRef,
      publisher: academyRef,
    },
    breadcrumbs(['Home', '/'], ['Blog', '/blog'], [article.title, article.path]),
  );
}
