import { useEffect } from 'react';
import { SITE_URL, type PageMeta } from './pageMeta';

function headElement<K extends 'meta' | 'link'>(tag: K, key: string, value: string) {
  let el = document.head.querySelector<HTMLElementTagNameMap[K]>(`${tag}[${key}="${value}"]`);
  if (!el) {
    el = document.createElement(tag);
    el.setAttribute(key, value);
    document.head.append(el);
  }
  return el;
}

/**
 * Keeps the title, description and canonical address in step with the page on screen.
 * Pages without an address of their own (not found) are hidden from search results.
 */
export function usePageMeta(meta: PageMeta | undefined) {
  const { title, description, path } = meta ?? {};

  useEffect(() => {
    if (title === undefined || description === undefined) return;
    document.title = title;
    headElement('meta', 'name', 'description').setAttribute('content', description);
    if (path) {
      headElement('link', 'rel', 'canonical').setAttribute('href', `${SITE_URL}${path}`);
      document.head.querySelector('meta[name="robots"]')?.remove();
    } else {
      document.head.querySelector('link[rel="canonical"]')?.remove();
      headElement('meta', 'name', 'robots').setAttribute('content', 'noindex');
    }
  }, [title, description, path]);
}
