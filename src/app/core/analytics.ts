import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { GA_MEASUREMENT_ID, SITE_URL } from './site';

export type Consent = 'granted' | 'denied';

const STORAGE_KEY = 'analytics-consent';
/** gtag.js stops sending hits while this window property is true. */
const DISABLE_FLAG = `ga-disable-${GA_MEASUREMENT_ID}`;

type GtagWindow = Window & { dataLayer?: unknown[] } & Record<string, unknown>;

/**
 * Google Analytics 4, loaded only after the visitor accepts (GDPR / CNIL), in the browser, on the
 * production host only (no data from localhost or Vercel previews). gtag.js waits until the page
 * has loaded and the main thread is idle, so it never competes with the first paint or hydration.
 *
 * Page views: the initial one comes from `config`; router navigations are counted by GA4's
 * enhanced measurement ("page changes based on browser history events"), so no router code here.
 */
@Injectable({ providedIn: 'root' })
export class Analytics {
  private readonly doc = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private loaded = false;

  private readonly _consent = signal<Consent | null>(null);
  /** The visitor's choice; null until they make one (or on the server). */
  readonly consent = this._consent.asReadonly();

  /** Called once from an app initializer. */
  init(): void {
    if (!this.isBrowser) return;
    this._consent.set(this.readChoice());
    if (this._consent() === 'granted') void this.load();
  }

  grant(): void {
    this.save('granted');
    const win = this.win();
    if (win) win[DISABLE_FLAG] = false;
    void this.load();
  }

  deny(): void {
    this.save('denied');
    const win = this.win();
    if (win) win[DISABLE_FLAG] = true;
    this.clearCookies();
  }

  /** Forgets the choice so the banner asks again ("Cookie settings" in the footer). */
  reset(): void {
    try {
      this.win()?.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage can be blocked (private mode).
    }
    this._consent.set(null);
  }

  private async load(): Promise<void> {
    const win = this.win();
    if (this.loaded || !win || win.location.hostname !== new URL(SITE_URL).hostname) return;
    this.loaded = true;

    if (this.doc.readyState !== 'complete') {
      await new Promise((resolve) => win.addEventListener('load', resolve, { once: true }));
    }
    await new Promise<void>((resolve) => {
      // Safari has no requestIdleCallback.
      if (typeof win.requestIdleCallback === 'function') win.requestIdleCallback(() => resolve(), { timeout: 3000 });
      else win.setTimeout(resolve, 500);
    });

    const dataLayer = (win.dataLayer ??= []);
    // gtag.js expects the `arguments` object itself, not an array.
    const gtag = function (): void {
      // eslint-disable-next-line prefer-rest-params
      dataLayer.push(arguments);
    } as (...args: unknown[]) => void;
    gtag('js', new Date());
    gtag('config', GA_MEASUREMENT_ID);

    const script = this.doc.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
    this.doc.head.appendChild(script);
  }

  private readChoice(): Consent | null {
    try {
      const stored = this.win()?.localStorage.getItem(STORAGE_KEY);
      if (stored === 'granted' || stored === 'denied') return stored;
    } catch {
      // ignore: ask again
    }
    return null;
  }

  private save(choice: Consent): void {
    this._consent.set(choice);
    try {
      this.win()?.localStorage.setItem(STORAGE_KEY, choice);
    } catch {
      // Storage can be blocked: the choice still applies for this visit.
    }
  }

  /** Removes the `_ga` / `_ga_<id>` cookies set before the visitor withdrew consent. */
  private clearCookies(): void {
    const host = this.win()?.location.hostname;
    if (!host) return;
    for (const entry of this.doc.cookie.split(';')) {
      const name = entry.split('=')[0].trim();
      if (!name.startsWith('_ga')) continue;
      for (const domain of ['', `; domain=${host}`, `; domain=.${host}`]) {
        this.doc.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
      }
    }
  }

  private win(): GtagWindow | null {
    return this.isBrowser ? (this.doc.defaultView as GtagWindow | null) : null;
  }
}
