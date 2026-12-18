import { Component, type ReactNode } from 'react';
import { SectionError } from '@/shared/components/ui/Loading';

const RELOAD_KEY = 'tfn_page_reload_at';
const RELOAD_GAP_MS = 30_000;

// Each deploy renames the page files, so a tab opened before it can ask for one that is gone.
const isMissingPageFile = (error: unknown) =>
  /dynamically imported module|importing a module script failed|unable to preload/i.test(
    error instanceof Error ? error.message : String(error),
  );

/** Reloads at most once per gap, so a page that keeps failing can't loop. */
function tryReload(): boolean {
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOAD_KEY) || 0) < RELOAD_GAP_MS) return false;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

interface Props {
  /** Clears the error when it changes, so other pages still open after a failure. */
  resetKey: string;
  children: ReactNode;
}

export class PageErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    if (isMissingPageFile(error)) tryReload();
  }

  componentDidUpdate(prev: Props) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) {
      this.setState({ failed: false });
    }
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section className="sec">
        <div className="wrap">
          <SectionError
            title="This page didn’t load"
            message="Please check your connection, then try again."
            onRetry={() => window.location.reload()}
          />
        </div>
      </section>
    );
  }
}
