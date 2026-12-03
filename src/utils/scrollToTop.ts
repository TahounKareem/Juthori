/**
 * Global Navigation Scroll-to-Top & Mobile Input Blur Utility
 * Guarantees every page, route, dashboard tab, and modal transition opens from y=0, x=0
 * across Desktop (Chrome/Safari/Firefox/Edge) and Mobile (iOS Safari / Android Chrome),
 * while also dismissing mobile virtual keyboards / preventing sticky iOS zoom offsets.
 */

export function disableBrowserScrollRestoration(): void {
  if (typeof window === 'undefined') return;
  try {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  } catch {
    // Ignore restricted history API environments
  }
}

export function blurActiveInputElement(): void {
  if (typeof document === 'undefined') return;
  try {
    const active = document.activeElement as HTMLElement | null;
    if (
      active &&
      typeof active.blur === 'function' &&
      active !== document.body &&
      active !== document.documentElement
    ) {
      active.blur();
    }
  } catch {
    // Ignore blur errors
  }
}

function snapWindowAndDocumentToTop(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const html = document.documentElement;
  const body = document.body;
  const root = document.getElementById('root');

  const prevHtmlBehavior = html.style.scrollBehavior;
  html.style.scrollBehavior = 'auto';

  try {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  } catch {
    window.scrollTo(0, 0);
  }

  html.scrollTop = 0;
  html.scrollLeft = 0;
  if (body) {
    body.scrollTop = 0;
    body.scrollLeft = 0;
  }
  if (root) {
    root.scrollTop = 0;
    root.scrollLeft = 0;
  }

  html.style.scrollBehavior = prevHtmlBehavior;
}

/**
 * Forces an immediate snap to the very top-start of the page, followed by a
 * post-paint animation-frame safeguard so newly mounted React views and
 * Framer Motion containers always open cleanly from the top on both desktop & mobile.
 */
export function forceScrollToTop(options?: { blurActive?: boolean }): void {
  if (typeof window === 'undefined') return;

  if (options?.blurActive) {
    blurActiveInputElement();
  }

  snapWindowAndDocumentToTop();

  // Re-assert after React layout & paint settle (guards against deferred height shifts)
  window.requestAnimationFrame(() => {
    snapWindowAndDocumentToTop();
    window.requestAnimationFrame(() => {
      snapWindowAndDocumentToTop();
    });
  });
}
