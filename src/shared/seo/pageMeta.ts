// Titles and descriptions for every page. The app uses these while people browse,
// and the build (build/seoPages.ts) writes them into each page's HTML for WhatsApp,
// Facebook and Google. Keep this file free of `@/` imports so the build can load it.

export const SITE_URL = 'https://tfnacademy.ng';
export const SITE_NAME = 'TFN Academy';
export const SHARE_IMAGE = `${SITE_URL}/og-image.jpg`;

export interface PageMeta {
  title: string;
  description: string;
  /** Site path such as `/apply`, or null when the page has no address of its own. */
  path: string | null;
}

const HOME_DESCRIPTION =
  'Practical tech, creative and business training for young Nigerians. Hands-on projects and globally recognised certifications. A subsidiary of TFN Solutions.';

const PAGES: Record<string, { title: string; description: string }> = {
  '/programmes': {
    title: 'Tech, Creative and Business Courses',
    description:
      'Explore TFN Academy courses in software, data, cybersecurity, design, marketing and business, each with hands-on projects and certification prep.',
  },
  '/about': {
    title: 'About Us',
    description:
      'TFN Academy is the training arm of TFN Solutions in Awka, preparing young Nigerians for remote roles, global freelance work and businesses of their own.',
  },
  '/admissions': {
    title: 'Admissions and Requirements',
    description:
      'Who can join TFN Academy, how you will learn, what to have ready and what happens after you apply.',
  },
  '/apply': {
    title: 'Apply or Join the Waitlist',
    description:
      'Choose your course and apply to TFN Academy, or join the waitlist to hear from us about your programme.',
  },
  '/contact': {
    title: 'Contact Us',
    description:
      'Questions about TFN Academy programmes, requirements or applying? Send a message and our admissions team will get back to you.',
  },
  '/scholarship': {
    title: 'Scholarships and Grants',
    description:
      'Apply for a TFN Academy scholarship or grant and start building a career in tech, creative or business skills.',
  },
  '/kids': {
    title: 'Holiday Tech Programmes for Kids and Teens',
    description:
      'Fun, hands-on school holiday programmes at TFN Academy that build digital skills, creativity and confidence in children and teenagers.',
  },
  '/corporate-training': {
    title: 'Corporate Digital Skills Training',
    description:
      'Workshops, bootcamps and ongoing upskilling programmes for institutions and organisations, delivered on-site or online by TFN Academy.',
  },
  '/hire-talents': {
    title: 'Hire Trained Tech and Creative Talent',
    description:
      'Meet TFN Academy graduates who have proven their skills through real projects across tech, creative and business, and find the right fit for your team.',
  },
  '/verify': {
    title: 'Verify a Certificate',
    description:
      'Employers, partners and learners can confirm a TFN Academy certificate is genuine by entering its certificate number.',
  },
  '/blog': {
    title: 'Blog: Career Advice and Study Tips',
    description:
      'Career advice, study tips and industry insights from TFN Academy to help you learn, build and grow.',
  },
  '/careers': {
    title: 'Careers and Open Roles',
    description:
      'Help train the next generation of Nigerian talent. See open roles at TFN Academy and apply to join the team.',
  },
  '/hub': {
    title: 'TFN Hub: Co-working Space in Awka',
    description:
      'A co-working space in Awka for techies, freelancers, founders and teams who need reliable power and internet. Reserve your space at TFN Hub.',
  },
};

export const STATIC_PATHS = ['/', ...Object.keys(PAGES)];

/** Collapses whitespace, drops Markdown marks and trims to a search-friendly length. */
function cleanText(value: string, max = 160): string {
  const text = value
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*`#>]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
}

/** Details for a fixed page. Unknown addresses get the "Page not found" details. */
export function staticPageMeta(pathname: string, siteName = SITE_NAME): PageMeta {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/') {
    return { title: `${siteName} | Learn, Build and Grow`, description: HOME_DESCRIPTION, path };
  }
  const page = Object.hasOwn(PAGES, path) ? PAGES[path] : undefined;
  if (!page) {
    return { title: `Page Not Found | ${siteName}`, description: HOME_DESCRIPTION, path: null };
  }
  return { title: `${page.title} | ${siteName}`, description: page.description, path };
}

export function programmeMeta(
  programme: { slug: string; name: string; tagline?: string | null },
  siteName = SITE_NAME,
): PageMeta & { path: string } {
  const name = cleanText(programme.name);
  const tagline = cleanText(programme.tagline || '').replace(/([^.!?])$/, '$1.');
  return {
    title: `${name} Course in Awka | ${siteName}`,
    description: cleanText(
      `${tagline} Learn ${name} at ${siteName} in Awka, with hands-on projects and certification prep.`,
    ),
    path: `/programmes/${encodeURIComponent(programme.slug)}`,
  };
}

export function blogPostMeta(
  post: { slug: string; title: string; excerpt?: string | null },
  siteName = SITE_NAME,
): PageMeta & { path: string } {
  const title = cleanText(post.title);
  return {
    title: `${title} | ${siteName}`,
    description: cleanText(post.excerpt || '') || `${title}. Read more on the ${siteName} blog.`,
    path: `/blog/${encodeURIComponent(post.slug)}`,
  };
}
