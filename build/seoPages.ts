import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Plugin } from 'vite';
import {
  SHARE_IMAGE,
  SITE_NAME,
  SITE_URL,
  STATIC_PATHS,
  blogPostMeta,
  programmeMeta,
  staticPageMeta,
  type PageMeta,
} from '../src/shared/seo/pageMeta.ts';
import {
  academySchema,
  articleSchema,
  courseSchema,
  type AcademyContact,
} from './structuredData.ts';

// WhatsApp and Facebook don't run JavaScript, so each page needs its tags in its own
// HTML. After the build, this copies index.html once per page into dist/_pages with
// that page's tags. public/.htaccess serves the copy while the link stays as /apply.
// It also writes sitemap.xml, the list of pages Google reads.

const LIVE_API = 'https://api.tfnacademy.ng/api/v1';

interface SharePage extends PageMeta {
  image?: string | null;
  publishedAt?: string | null;
  schema?: Record<string, unknown>;
  noindex?: boolean;
}

interface ProgrammeItem {
  slug: string;
  name: string;
  tagline: string | null;
}

interface BlogItem {
  slug: string;
  title: string;
  excerpt: string | null;
  cover_url: string | null;
  published_at: string | null;
  author_name: string | null;
}

interface PublicSettings extends AcademyContact {
  features?: Record<string, boolean>;
}

/** Pages an admin can switch off, which then show "Page not found". */
const PAGE_FEATURES: Record<string, string> = {
  '/kids': 'kids',
  '/corporate-training': 'corporate',
  '/hire-talents': 'talent',
  '/careers': 'careers',
  '/hub': 'hub',
};

const escapeHtml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

function renderPage(template: string, page: SharePage): string {
  const url = page.path === null ? null : `${SITE_URL}${page.path}`;
  const og = (property: string, content: string) =>
    `<meta property="${property}" content="${escapeHtml(content)}" />`;

  const tags = [
    `<title>${escapeHtml(page.title)}</title>`,
    `<meta name="description" content="${escapeHtml(page.description)}" />`,
    ...(url ? [`<link rel="canonical" href="${escapeHtml(url)}" />`, og('og:url', url)] : []),
    og('og:type', page.publishedAt ? 'article' : 'website'),
    og('og:site_name', SITE_NAME),
    og('og:locale', 'en_NG'),
    og('og:title', page.title),
    og('og:description', page.description),
    og('og:image', page.image || SHARE_IMAGE),
    // Only the default image has a known size.
    ...(page.image ? [] : [og('og:image:width', '1200'), og('og:image:height', '630')]),
    og('og:image:alt', page.title),
    ...(page.publishedAt ? [og('article:published_time', page.publishedAt)] : []),
    '<meta name="twitter:card" content="summary_large_image" />',
    ...(page.noindex ? ['<meta name="robots" content="noindex" />'] : []),
    ...(page.schema
      ? [
          // Escaping "<" stops text from the admin closing the script tag.
          `<script type="application/ld+json">${JSON.stringify(page.schema).replaceAll('<', '\\u003c')}</script>`,
        ]
      : []),
  ].join('\n    ');

  const withoutDefaults = template
    .replace(/\s*<meta name="description"[^>]*>/, '')
    .replace(/<title>[^<]*<\/title>/, '<!--seo-->');
  if (!withoutDefaults.includes('<!--seo-->')) {
    throw new Error('index.html needs a <title> for the page tags to replace');
  }
  return withoutDefaults.replace('<!--seo-->', () => tags);
}

function renderSitemap(pages: SharePage[]): string {
  const urls = pages.map((page) => `  <url><loc>${escapeHtml(`${SITE_URL}${page.path}`)}</loc></url>`);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  return (await res.json()) as T;
}

async function getAll<T>(url: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1, last = 1; page <= last; page++) {
    const body = await getJson<{ data: T[]; meta?: { last_page?: number } }>(
      `${url}?per_page=100&page=${page}`,
    );
    items.push(...body.data);
    last = body.meta?.last_page ?? 1;
  }
  return items;
}

async function programmePages(api: string): Promise<SharePage[]> {
  const list = await getAll<{ slug: string }>(`${api}/programmes`);
  // The list only has short names, so read each programme for its full name.
  return Promise.all(
    list.map(async ({ slug }) => {
      const url = `${api}/programmes/${encodeURIComponent(slug)}`;
      const programme = (await getJson<{ data: ProgrammeItem }>(url)).data;
      const meta = programmeMeta(programme);
      return {
        ...meta,
        schema: courseSchema({
          name: programme.name,
          description: meta.description,
          path: meta.path,
        }),
      };
    }),
  );
}

async function blogPages(api: string): Promise<SharePage[]> {
  const posts = await getAll<BlogItem>(`${api}/blog`);
  return posts.map((post) => {
    const meta = blogPostMeta(post);
    return {
      ...meta,
      image: post.cover_url,
      publishedAt: post.published_at,
      schema: articleSchema({
        title: post.title,
        description: meta.description,
        path: meta.path,
        image: post.cover_url || SHARE_IMAGE,
        author: post.author_name,
        publishedAt: post.published_at,
      }),
    };
  });
}

export function seoPages(apiBaseUrl: string): Plugin {
  const api = apiBaseUrl.replace(/\/+$/, '');
  let outDir = '';

  return {
    name: 'tfn-seo-pages',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    async writeBundle() {
      this.info(`Using content from ${api}`);
      if (api !== LIVE_API) {
        this.warn(
          `This build uses TESTING content (${api}). Do not upload it to ${SITE_URL}. ` +
            `For the live site, set VITE_API_BASE_URL=${LIVE_API}/ and build again.`,
        );
      }

      let settings: PublicSettings = {};
      try {
        settings = (await getJson<{ data: PublicSettings }>(`${api}/settings/public`)).data;
      } catch (error) {
        this.warn(`No contact details written for Google: ${String(error)}`);
      }

      const pages: SharePage[] = STATIC_PATHS.map((p) => {
        const meta = staticPageMeta(p);
        return p === '/' ? { ...meta, schema: academySchema(settings, meta.description) } : meta;
      });
      const results = await Promise.allSettled([programmePages(api), blogPages(api)]);
      results.forEach((result, i) => {
        if (result.status === 'fulfilled') {
          pages.push(...result.value);
        } else {
          // Those pages still open; they just share the general preview until the next build.
          const kind = i === 0 ? 'programmes' : 'blog posts';
          this.warn(`No page tags or sitemap entries written for ${kind}: ${String(result.reason)}`);
        }
      });

      const indexFile = path.join(outDir, 'index.html');
      const pagesDir = path.join(outDir, '_pages');
      const template = await readFile(indexFile, 'utf8');

      const write = async (file: string, page: SharePage) => {
        await mkdir(path.dirname(file), { recursive: true });
        await writeFile(file, renderPage(template, page));
      };

      await Promise.all(
        pages.map((page) =>
          write(page.path === '/' ? indexFile : path.join(pagesDir, `${page.path}.html`), page),
        ),
      );
      // A programme or post published since this build gets the general
      // preview without claiming to be the homepage.
      await write(path.join(pagesDir, 'fallback.html'), { ...staticPageMeta('/'), path: null });
      await write(path.join(pagesDir, '404.html'), { ...staticPageMeta('/404'), noindex: true });

      const listed = pages.filter((page) => {
        const feature = PAGE_FEATURES[page.path ?? ''];
        return !feature || settings.features?.[feature] !== false;
      });
      await writeFile(path.join(outDir, 'sitemap.xml'), renderSitemap(listed));

      this.info(`Wrote page tags for ${pages.length} pages and listed ${listed.length} in sitemap.xml`);
    },
  };
}
