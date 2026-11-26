import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, PLATFORM_ID, afterNextRender, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import type Lenis from 'lenis';
import { filter } from 'rxjs';

type Gsap = typeof import('gsap').gsap;
type ScrollTriggerApi = typeof import('gsap/ScrollTrigger').ScrollTrigger;

/** Elements entering within this window are revealed together, one after the other. */
const STAGGER = 0.08;
/** After a fast jump many elements enter at once: the delay stops growing past this many. */
const MAX_STAGGERED = 6;

/**
 * Scroll and motion layer, browser only:
 * - Lenis smooth scrolling, driven by the GSAP ticker so ScrollTrigger stays in sync;
 * - scroll reveals for every `[appReveal]` element (found in the DOM, so it also works for
 *   `@defer (hydrate on viewport)` sections whose components only start once on screen);
 * - section headings revealed with a sliding mask, a hero parallax, the experience timeline
 *   progress line and magnetic buttons (`[data-magnetic]`, fine pointers only).
 *
 * Nothing runs with prefers-reduced-motion, without JavaScript or on the server: the prerendered
 * page is always fully visible. GSAP and Lenis are loaded lazily, after the first render.
 */
@Injectable({ providedIn: 'root' })
export class Motion {
  private readonly doc = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private gsap: Gsap | null = null;
  private trigger: ScrollTriggerApi | null = null;
  private lenis: Lenis | null = null;
  private readonly seen = new WeakSet<Element>();
  private entering: HTMLElement[] = [];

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

    const [{ gsap }, { ScrollTrigger }, { default: LenisCtor }] = await Promise.all([
      import('gsap'),
      import('gsap/ScrollTrigger'),
      import('lenis'),
    ]);
    gsap.registerPlugin(ScrollTrigger);
    this.gsap = gsap;
    this.trigger = ScrollTrigger;

    // Lenis on the GSAP ticker: one animation loop for smooth scrolling and scroll-linked effects.
    const lenis = new LenisCtor({ autoRaf: false, lerp: 0.1 });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number): void => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    this.lenis = lenis;

    this.scan(this.doc.body);
    // Pages rendered later (navigation, deferred blocks) bring new elements to animate.
    const mutations = new MutationObserver((records) => {
      for (const record of records) {
        record.addedNodes.forEach((node) => node instanceof HTMLElement && this.scan(node));
      }
    });
    mutations.observe(this.doc.body, { childList: true, subtree: true });

    // Deferred sections change the page height: keep trigger positions right.
    let refreshTimer = 0;
    const resize = new ResizeObserver(() => {
      win.clearTimeout(refreshTimer);
      refreshTimer = win.setTimeout(() => ScrollTrigger.refresh(), 150);
    });
    resize.observe(this.doc.body);

    // A glide still running when a link is clicked would carry on over the next page and undo
    // ScrollManager's positioning (top of page, kept place, restored position): cancel it.
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationStart),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        lenis.stop();
        lenis.start();
      });

    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() =>
        win.requestAnimationFrame(() => {
          // Triggers of the previous page point at removed elements.
          ScrollTrigger.getAll().forEach((t) => t.trigger && !t.trigger.isConnected && t.kill());
          ScrollTrigger.refresh();
        }),
      );

    this.destroyRef.onDestroy(() => {
      mutations.disconnect();
      resize.disconnect();
      gsap.ticker.remove(tick);
      lenis.destroy();
      ScrollTrigger.killAll();
    });
  }

  /** Wires every animated element inside `root` (and `root` itself). */
  private scan(root: HTMLElement): void {
    const all = (selector: string): HTMLElement[] => [
      ...(root.matches(selector) ? [root] : []),
      ...Array.from(root.querySelectorAll<HTMLElement>(selector)),
    ];
    all('[appreveal]').forEach((el) => this.once(el, () => this.reveal(el)));
    all('[data-motion="hero"]').forEach((el) => this.once(el, () => this.heroParallax(el)));
    all('[data-motion="timeline"]').forEach((el) => this.once(el, () => this.timeline(el)));
    if (this.doc.defaultView?.matchMedia('(pointer: fine)').matches) {
      all('[data-magnetic]').forEach((el) => this.once(el, () => this.magnetic(el)));
    }
  }

  private once(el: Element, wire: () => void): void {
    if (this.seen.has(el)) return;
    this.seen.add(el);
    wire();
  }

  /** Fade and rise on first entry; headings slide out of a mask instead. Skips what is already on screen. */
  private reveal(el: HTMLElement): void {
    const { gsap, trigger } = this;
    const win = this.doc.defaultView;
    if (!gsap || !trigger || !win || el.getBoundingClientRect().top < win.innerHeight) return;

    const heading = el.matches('h2');
    // Opacity only, never `visibility: hidden` (autoAlpha): a waiting element must stay in the tab
    // order and the accessibility tree. Focusing it scrolls it into view, which reveals it.
    // CSS transitions are paused meanwhile, or they would smooth every frame of the tween again.
    gsap.set(el, heading ? { clipPath: 'inset(0 0 100% 0)', yPercent: 40 } : { opacity: 0, y: 28, transition: 'none' });
    trigger.create({
      trigger: el,
      start: 'top 92%',
      once: true,
      onEnter: () => this.queue(el),
    });
  }

  /** Elements entering in the same frame are revealed one after the other. */
  private queue(el: HTMLElement): void {
    this.entering.push(el);
    if (this.entering.length > 1) return;
    this.doc.defaultView?.requestAnimationFrame(() => {
      const batch = this.entering;
      this.entering = [];
      batch.forEach((item, i) => {
        const delay = Math.min(i, MAX_STAGGERED) * STAGGER;
        if (item.matches('h2')) {
          this.gsap?.to(item, { clipPath: 'inset(0 0 0% 0)', yPercent: 0, duration: 0.9, delay, ease: 'expo.out', clearProps: 'clipPath,transform' });
        } else {
          this.gsap?.to(item, { opacity: 1, y: 0, duration: 0.8, delay, ease: 'power3.out', clearProps: 'opacity,transform,transition' });
        }
      });
    });
  }

  /** Hero content drifts up and fades while its background lags behind, as the page scrolls away. */
  private heroParallax(hero: HTMLElement): void {
    const { gsap } = this;
    const content = hero.querySelector('[data-motion="hero-content"]');
    const background = hero.querySelector('[data-motion="hero-bg"]');
    if (!gsap || !content || !background) return;
    const scroll = { trigger: hero, start: 'top top', end: 'bottom top', scrub: true };
    gsap.to(content, { yPercent: -18, opacity: 0.15, ease: 'none', scrollTrigger: scroll });
    gsap.to(background, { yPercent: 22, ease: 'none', scrollTrigger: scroll });
  }

  /** The accent line over the experience timeline fills in as the list scrolls through. */
  private timeline(line: HTMLElement): void {
    const list = line.parentElement;
    if (!this.gsap || !list) return;
    this.gsap.fromTo(
      line,
      { scaleY: 0, opacity: 1 },
      { scaleY: 1, ease: 'none', scrollTrigger: { trigger: list, start: 'top 70%', end: 'bottom 60%', scrub: 0.6 } },
    );
  }

  /** The element leans towards the pointer, and springs back when it leaves. */
  private magnetic(el: HTMLElement): void {
    const { gsap } = this;
    if (!gsap) return;
    const toX = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3.out' });
    const toY = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3.out' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      toX((e.clientX - (r.left + r.width / 2)) * 0.25);
      toY((e.clientY - (r.top + r.height / 2)) * 0.35);
    });
    el.addEventListener('pointerleave', () => {
      toX(0);
      toY(0);
    });
  }
}
