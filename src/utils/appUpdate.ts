// In-app update check.
//
// Students keep the PWA open for hours at a time, so a new deployment
// never reaches an already-open page on its own: no re-navigation
// happens, and the page keeps running the bundle it was loaded with.
// This module polls the live page HTML (cache-busted, no-store) and
// compares the main bundle name it references with the bundle this
// page is currently running. When they differ, the callback fires
// once per detected version so the app can show a «تحديث الآن»
// banner. It NEVER reloads by itself — the student chooses when.

const BUNDLE_RE = /index-[A-Za-z0-9_-]+\.js/;
const CHECK_INTERVAL_MS = 60_000;

/** The bundle filename this page was loaded with, or null if unknown. */
function getRunningBundle(): string | null {
  try {
    const src = document
      .querySelector('script[src*="/assets/index-"]')
      ?.getAttribute('src');
    if (!src) return null;
    const match = src.match(BUNDLE_RE);
    return match ? match[0] : null;
  } catch {
    return null;
  }
}

/** The bundle filename the live site currently serves, or null on any failure. */
async function fetchLiveBundle(): Promise<string | null> {
  try {
    const res = await fetch(`/?u=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const html = await res.text();
    const match = html.match(BUNDLE_RE);
    return match ? match[0] : null;
  } catch {
    return null;
  }
}

/**
 * Start watching for a newer deployed build: checks immediately, then
 * every 60 seconds, and whenever the page becomes visible again.
 * `onUpdateAvailable(newBundle)` is invoked at most once per detected
 * version. Returns a stop function. All errors are silent; never throws.
 */
export function startAppUpdateCheck(
  onUpdateAvailable: (newBundle: string) => void
): () => void {
  let stopped = false;
  const flagged = new Set<string>();

  const check = async (): Promise<void> => {
    if (stopped) return;
    try {
      const running = getRunningBundle();
      if (!running) return;
      const live = await fetchLiveBundle();
      if (stopped || !live) return;
      if (live !== running && !flagged.has(live)) {
        flagged.add(live);
        onUpdateAvailable(live);
      }
    } catch {
      // Silent — a failed check simply retries on the next tick.
    }
  };

  void check();
  const timer = window.setInterval(() => {
    void check();
  }, CHECK_INTERVAL_MS);

  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      void check();
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  return () => {
    stopped = true;
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisibilityChange);
  };
}
