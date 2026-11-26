import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, PLATFORM_ID, afterNextRender, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import type Lenis from 'lenis';
import { filter } from 'rxjs';
import { MOTION_RULES, type Gsap, type GsapContext, type MotionKit, type ScrollTriggerApi, type SplitTextApi } from './recipes';

/** Elements entering within this window are revealed together, one after the other. */
const STAGGER = 0.08;
/** After a fast jump many elements enter at once: the delay stops growing past this many. */
const MAX_STAGGERED = 6;

const MOTION_OK = '(prefers-reduced-motion: no-preference)';

/**
 * Scroll and motion layer, browser only. GSAP (ScrollTrigger, SplitText) and Lenis are loaded
 * lazily once the page has loaded and the main thread is idle.
 *
 * Elements opt in through markup (`[appReveal]`, `[appSplit]`, `[data-motion]`, `[data-magnetic]`,
 * see `MOTION_RULES`). They are found in the DOM rather than by per-component code: sections inside
 * `@defer (hydrate on viewport)` only start their components once on screen, too late to hide them.
 * Each element gets its own `gsap.context()`, reverted when it leaves the page, when its text
 * changes (language switch, see `shared/split.directive.ts`) or when a media condition changes.
 *
 * `gsap.matchMedia()` gates everything: with prefers-reduced-motion nothing runs (and turning it on
 * mid-visit reverts what ran), hover effects need a fine pointer, some effects a wide screen.
 * Without JavaScript or on the server the prerendered page is always fully visible.
 */
@Injectable({ providedIn: 'root' })
export class Motion {
  private readonly doc = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private lenis: Lenis | null = null;
  private session: MotionSession | null = null;

  /** Called once from an app initializer. */
  init(): void {
    if (!this.isBrowser) return;
    afterNextRender(() => void this.start());
  }

  /**
   * Scrolls to an element: through Lenis when it runs (CSS smooth scrolling is turned off while
   * Lenis is active), natively otherwise. Both honour `scroll-padding-top` for the sticky header.
   */
  scrollTo(target: HTMLElement): void {
    if (this.lenis) this.lenis.scrollTo(target);
    else target.scrollIntoView({ block: 'start' });
  }

  /** Reverts whatever was done to `el` (e.g. right before Angular replaces its text). */
  release(el: HTMLElement): void {
    this.session?.release(el);
  }

  /** Wires `el` again after `release`. */
  wire(el: HTMLElement): void {
    this.session?.wire(el);
  }

  private async start(): Promise<void> {
    const win = this.doc.defaultView;
    if (!win || typeof win.matchMedia !== 'function') return;
    if (win.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Motion is an enhancement: wait until the page has loaded and the main thread is idle, so
    // loading and running GSAP never competes with the first paint or with hydration.
    if (this.doc.readyState !== 'complete') {
      await new Promise((resolve) => win.addEventListener('load', resolve, { once: true }));
    }
    await new Promise<void>((resolve) => {
      // Safari has no requestIdleCallback.
      if (typeof win.requestIdleCallback === 'function') win.requestIdleCallback(() => resolve(), { timeout: 2000 });
      else win.setTimeout(resolve, 300);
    });

    const [{ gsap }, { ScrollTrigger }, { SplitText }, { default: LenisCtor }] = await Promise.all([
      import('gsap'),
      import('gsap/ScrollTrigger'),
      import('gsap/SplitText'),
      import('lenis'),
    ]);
    gsap.registerPlugin(ScrollTrigger, SplitText);

    const mm = gsap.matchMedia();

    // Lenis on the GSAP ticker: one animation loop for smooth scrolling and scroll-linked effects.
    mm.add(MOTION_OK, () => {
      const lenis = new LenisCtor({ autoRaf: false, lerp: 0.1 });
      lenis.on('scroll', ScrollTrigger.update);
      const tick = (time: number): void => lenis.raf(time * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      this.lenis = lenis;
      return () => {
        gsap.ticker.remove(tick);
        lenis.destroy();
        this.lenis = null;
      };
    });

    // Rebuilt whenever a condition changes (resizing across the breakpoint, switching input device).
    mm.add({ motion: MOTION_OK, desktop: '(min-width: 768px)', finePointer: '(pointer: fine)' }, (context) => {
      const conditions = context.conditions ?? {};
      if (!conditions['motion']) return;
      const session = new MotionSession(this.doc, win, gsap, ScrollTrigger, SplitText, {
        desktop: conditions['desktop'] ?? false,
        finePointer: conditions['finePointer'] ?? false,
      });
      this.session = session;
      session.start();
      return () => {
        session.destroy();
        if (this.session === session) this.session = null;
      };
    });

    // A glide still running when a link is clicked would carry on over the next page and undo
    // ScrollManager's positioning (top of page, kept place, restored position): cancel it.
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationStart),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        this.lenis?.stop();
        this.lenis?.start();
      });

    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => win.requestAnimationFrame(() => this.session?.afterNavigation()));

    this.destroyRef.onDestroy(() => mm.revert());
  }
}

/** Everything wired while one set of media conditions holds. */
class MotionSession {
  private readonly wired = new Map<HTMLElement, GsapContext>();
  private readonly selector = MOTION_RULES.map((rule) => rule.selector).join(',');
  private readonly kit: MotionKit;
  private readonly mutations: MutationObserver;
  private readonly resize: ResizeObserver;
  private entering: ((delay: number) => void)[] = [];
  private refreshTimer = 0;

  constructor(
    private readonly doc: Document,
    private readonly win: Window,
    private readonly gsap: Gsap,
    private readonly trigger: ScrollTriggerApi,
    splitText: SplitTextApi,
    conditions: { desktop: boolean; finePointer: boolean },
  ) {
    this.kit = {
      gsap,
      ScrollTrigger: trigger,
      SplitText: splitText,
      win,
      ...conditions,
      enqueue: (play) => this.enqueue(play),
      isOnScreen: (el) => el.getBoundingClientRect().top < win.innerHeight,
    };
    // Pages rendered later (navigation, deferred blocks) bring new elements; removed ones are reverted.
    this.mutations = new MutationObserver((records) => {
      let removed = false;
      for (const record of records) {
        record.addedNodes.forEach((node) => node instanceof HTMLElement && this.scan(node));
        removed ||= record.removedNodes.length > 0;
      }
      if (removed) this.sweep();
    });
    // Deferred sections change the page height: keep trigger positions right.
    this.resize = new ResizeObserver(() => {
      this.win.clearTimeout(this.refreshTimer);
      this.refreshTimer = this.win.setTimeout(() => this.trigger.refresh(), 150);
    });
  }

  start(): void {
    this.scan(this.doc.body);
    this.mutations.observe(this.doc.body, { childList: true, subtree: true });
    this.resize.observe(this.doc.body);
  }

  destroy(): void {
    this.mutations.disconnect();
    this.resize.disconnect();
    this.win.clearTimeout(this.refreshTimer);
    this.entering = [];
    this.wired.forEach((ctx) => ctx.revert());
    this.wired.clear();
  }

  /** Runs every matching recipe for `el` in one context. */
  wire(el: HTMLElement): void {
    if (this.wired.has(el) || !el.isConnected) return;
    const rules = MOTION_RULES.filter((rule) => el.matches(rule.selector));
    if (!rules.length) return;
    const ctx = this.gsap.context((self: GsapContext) => {
      const cleanups = rules
        .map((rule) => rule.recipe(el, this.kit, self))
        .filter((fn): fn is () => void => typeof fn === 'function');
      return () => cleanups.forEach((cleanup) => cleanup());
    }, el);
    this.wired.set(el, ctx);
  }

  release(el: HTMLElement): void {
    this.wired.get(el)?.revert();
    this.wired.delete(el);
  }

  afterNavigation(): void {
    // Elements of the previous page are gone: revert their tweens and triggers.
    this.sweep();
    this.trigger.refresh();
  }

  /** Wires every animated element inside `root` (and `root` itself). */
  private scan(root: HTMLElement): void {
    if (root.matches(this.selector)) this.wire(root);
    root.querySelectorAll<HTMLElement>(this.selector).forEach((el) => this.wire(el));
  }

  private sweep(): void {
    this.wired.forEach((ctx, el) => {
      if (el.isConnected) return;
      ctx.revert();
      this.wired.delete(el);
    });
  }

  private enqueue(play: (delay: number) => void): void {
    this.entering.push(play);
    if (this.entering.length > 1) return;
    this.win.requestAnimationFrame(() => {
      const batch = this.entering;
      this.entering = [];
      batch.forEach((item, i) => item(Math.min(i, MAX_STAGGERED) * STAGGER));
    });
  }
}
