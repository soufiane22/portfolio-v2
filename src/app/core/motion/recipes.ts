export type Gsap = typeof import('gsap').gsap;
export type ScrollTriggerApi = typeof import('gsap/ScrollTrigger').ScrollTrigger;
export type SplitTextApi = typeof import('gsap/SplitText').SplitText;
export type GsapContext = ReturnType<Gsap['context']>;

/** What a recipe gets to work with. Every recipe runs inside its own `gsap.context()`. */
export interface MotionKit {
  readonly gsap: Gsap;
  readonly ScrollTrigger: ScrollTriggerApi;
  readonly SplitText: SplitTextApi;
  readonly win: Window;
  /** Viewport at least 768px wide (same breakpoint as the hero terrain). */
  readonly desktop: boolean;
  /** Mouse or trackpad: hover effects only make sense there. */
  readonly finePointer: boolean;
  /** Elements entering in the same frame (a fast jump, an anchor link) play one after the other. */
  enqueue(play: (delay: number) => void): void;
  /** Already (at least partly) on screen: hiding it now would make it flash, so it is left alone. */
  isOnScreen(el: Element): boolean;
}

/**
 * Wires one element. Tweens, ScrollTriggers and splits created here are recorded by the element's
 * context and reverted with it; anything created later (in a callback) must go through `ctx.add`.
 * Returns an optional cleanup for what GSAP does not own (event listeners, custom properties).
 */
export type Recipe = (el: HTMLElement, kit: MotionKit, ctx: GsapContext) => void | (() => void);

export interface MotionRule {
  readonly selector: string;
  readonly recipe: Recipe;
}

const EASE = 'power3.out';
const EASE_STRONG = 'expo.out';

/** Fade and rise on first entry. Opacity only, never `visibility`: a waiting element stays in the tab order and the accessibility tree. */
const reveal: Recipe = (el, { gsap, ScrollTrigger, enqueue, isOnScreen }, ctx) => {
  if (isOnScreen(el)) return;
  // CSS transitions are paused meanwhile, or they would smooth every frame of the tween again.
  gsap.set(el, { opacity: 0, y: 28, transition: 'none' });
  ScrollTrigger.create({
    trigger: el,
    start: 'top 92%',
    once: true,
    onEnter: () =>
      enqueue((delay) =>
        ctx.add(() => gsap.to(el, { opacity: 1, y: 0, duration: 0.9, delay, ease: EASE, clearProps: 'opacity,transform,transition' })),
      ),
  });
};

/**
 * Headings (`[appSplit]`): each line rises out of its own mask. The split is reverted once played,
 * so the heading is plain text again for selection, resizing and the next language switch.
 */
const splitReveal: Recipe = (el, { gsap, ScrollTrigger, SplitText, enqueue, isOnScreen }, ctx) => {
  if (isOnScreen(el)) return;
  let lines: Element[] = [];
  const split = SplitText.create(el, {
    type: 'lines',
    mask: 'lines',
    linesClass: 'split-line',
    aria: 'auto',
    // Lines are measured: a resize or a late font re-splits them, still hidden.
    autoSplit: true,
    onSplit: (self) => {
      lines = self.lines;
      gsap.set(lines, { yPercent: 110 });
    },
  });
  ScrollTrigger.create({
    trigger: el,
    start: 'top 90%',
    once: true,
    onEnter: () =>
      enqueue((delay) =>
        ctx.add(() =>
          gsap.to(lines, { yPercent: 0, duration: 1.1, delay, stagger: 0.09, ease: EASE_STRONG, onComplete: () => split.revert() }),
        ),
      ),
  });
};

/** Long paragraph (`[appSplit]` in scrub mode): words light up one after the other as it scrolls through. */
const splitScrub: Recipe = (el, { gsap, SplitText, win }) => {
  // Only when the paragraph has not started its run yet: nothing already read suddenly dims.
  if (el.getBoundingClientRect().top < win.innerHeight * 0.85) return;
  SplitText.create(el, {
    type: 'words',
    // The words stay readable as they are: an aria-label on a plain span is not reliably announced,
    // and 'auto' would hide the words themselves from assistive technologies.
    aria: 'none',
    autoSplit: true,
    // Returned so SplitText reverts it and rebuilds it on every re-split.
    onSplit: (self) =>
      gsap.fromTo(
        self.words,
        { opacity: 0.3 },
        { opacity: 1, ease: 'none', stagger: 0.1, scrollTrigger: { trigger: el, start: 'top 85%', end: 'bottom 62%', scrub: 0.4 } },
      ),
  });
};

/**
 * A block whose `[data-stagger]` parts appear in order once it enters: `dot` pops in, `wipe` is
 * drawn from the left (rows with a border), anything else fades and rises.
 */
const cascade: Recipe = (el, { gsap, ScrollTrigger, enqueue, isOnScreen }, ctx) => {
  if (isOnScreen(el)) return;
  const parts = Array.from(el.querySelectorAll<HTMLElement>('[data-stagger]'));
  if (!parts.length) return;
  const tl = gsap.timeline({ paused: true });
  let order = 0;
  for (const part of parts) {
    switch (part.dataset['stagger']) {
      case 'dot':
        tl.fromTo(part, { scale: 0 }, { scale: 1, duration: 0.7, ease: 'back.out(2.5)', clearProps: 'transform' }, 0);
        break;
      case 'wipe':
        tl.fromTo(
          part,
          { clipPath: 'inset(0 100% 0 0)' },
          { clipPath: 'inset(0 0% 0 0)', duration: 1, ease: 'expo.inOut', clearProps: 'clipPath' },
          Math.min(order++, 8) * 0.08,
        );
        break;
      default:
        tl.fromTo(
          part,
          { opacity: 0, y: 16 },
          { opacity: 1, y: 0, duration: 0.8, ease: EASE, clearProps: 'opacity,transform' },
          Math.min(order++, 10) * 0.06,
        );
    }
  }
  ScrollTrigger.create({
    trigger: el,
    start: 'top 86%',
    once: true,
    onEnter: () => enqueue((delay) => ctx.add(() => gsap.delayedCall(delay, () => void tl.play()))),
  });
};

/** Hero: content drifts up and fades while its background lags behind, as the page scrolls away. */
const heroParallax: Recipe = (hero, { gsap }) => {
  const content = hero.querySelector('[data-motion="hero-content"]');
  const background = hero.querySelector('[data-motion="hero-bg"]');
  if (!content || !background) return;
  const scroll = { trigger: hero, start: 'top top', end: 'bottom top', scrub: true };
  gsap.to(content, { yPercent: -18, opacity: 0.15, ease: 'none', scrollTrigger: scroll });
  gsap.to(background, { yPercent: 22, ease: 'none', scrollTrigger: scroll });
};

/** Experience: the accent line over the timeline is drawn as the list scrolls through. */
const timelineLine: Recipe = (line, { gsap }) => {
  const list = line.parentElement;
  if (!list) return;
  gsap.fromTo(
    line,
    { scaleY: 0, opacity: 1 },
    { scaleY: 1, ease: 'none', scrollTrigger: { trigger: list, start: 'top 70%', end: 'bottom 60%', scrub: 0.6 } },
  );
};

/** Portrait: the photo is unmasked from the bottom while it settles, then the frame follows. */
const photo: Recipe = (el, { gsap, ScrollTrigger, isOnScreen }) => {
  if (isOnScreen(el)) return;
  const image = el.querySelector('[data-part="image"]');
  const plate = el.querySelector('[data-part="plate"]');
  const corners = el.querySelectorAll('[data-part="corner"]');
  if (!image) return;
  const tl = gsap.timeline({ paused: true });
  tl.fromTo(
    image,
    { clipPath: 'inset(100% 0% 0% 0% round 1rem)', scale: 1.15 },
    { clipPath: 'inset(0% 0% 0% 0% round 1rem)', scale: 1, duration: 1.4, ease: EASE_STRONG, clearProps: 'clipPath,transform' },
  );
  if (plate) tl.fromTo(plate, { opacity: 0 }, { opacity: 1, duration: 1, ease: EASE, clearProps: 'opacity' }, 0.25);
  if (corners.length) {
    tl.fromTo(
      corners,
      { opacity: 0, scale: 0.6 },
      { opacity: 1, scale: 1, duration: 0.9, stagger: 0.12, ease: EASE_STRONG, clearProps: 'opacity,transform' },
      0.55,
    );
  }
  ScrollTrigger.create({ trigger: el, start: 'top 85%', once: true, onEnter: () => void tl.play() });
};

/** Case study screenshots: each frame's image is unmasked in turn as the gallery enters. */
const gallery: Recipe = (el, { gsap, isOnScreen }) => {
  if (isOnScreen(el)) return;
  const images = el.querySelectorAll('[data-part="image"]');
  if (!images.length) return;
  gsap.fromTo(
    images,
    { clipPath: 'inset(100% 0% 0% 0% round 1.2rem)', scale: 1.12 },
    {
      clipPath: 'inset(0% 0% 0% 0% round 1.2rem)',
      scale: 1,
      duration: 1.3,
      stagger: 0.12,
      ease: EASE_STRONG,
      clearProps: 'clipPath,transform',
      scrollTrigger: { trigger: el, start: 'top 85%', once: true },
    },
  );
};

/** Project card: leans slightly towards the pointer and a soft light follows it (CSS `.card-glow`). */
const card: Recipe = (el, { gsap, desktop, finePointer }) => {
  if (!desktop || !finePointer) return;
  const toX = gsap.quickTo(el, 'rotationX', { duration: 0.6, ease: EASE });
  const toY = gsap.quickTo(el, 'rotationY', { duration: 0.6, ease: EASE });
  const enter = (): void => void gsap.set(el, { transformPerspective: 1000 });
  const move = (e: PointerEvent): void => {
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    toY((x - 0.5) * 5);
    toX((0.5 - y) * 5);
    el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
  };
  const leave = (): void => {
    toX(0);
    toY(0);
  };
  el.addEventListener('pointerenter', enter);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', leave);
  return () => {
    el.removeEventListener('pointerenter', enter);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerleave', leave);
    el.style.removeProperty('--mx');
    el.style.removeProperty('--my');
    gsap.set(el, { clearProps: 'transform' });
  };
};

/** The element leans towards the pointer, and springs back when it leaves. */
const magnetic: Recipe = (el, { gsap, finePointer }) => {
  if (!finePointer) return;
  const toX = gsap.quickTo(el, 'x', { duration: 0.5, ease: EASE });
  const toY = gsap.quickTo(el, 'y', { duration: 0.5, ease: EASE });
  const move = (e: PointerEvent): void => {
    const r = el.getBoundingClientRect();
    toX((e.clientX - (r.left + r.width / 2)) * 0.25);
    toY((e.clientY - (r.top + r.height / 2)) * 0.35);
  };
  const leave = (): void => {
    toX(0);
    toY(0);
  };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', leave);
  return () => {
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerleave', leave);
    gsap.set(el, { clearProps: 'transform' });
  };
};

/** Markup hooks → recipes. Attribute names are matched case-insensitively in HTML (`appReveal`). */
export const MOTION_RULES: readonly MotionRule[] = [
  { selector: '[appreveal]', recipe: reveal },
  { selector: '[data-split="reveal"]', recipe: splitReveal },
  { selector: '[data-split="scrub"]', recipe: splitScrub },
  { selector: '[data-motion="cascade"]', recipe: cascade },
  { selector: '[data-motion="hero"]', recipe: heroParallax },
  { selector: '[data-motion="timeline"]', recipe: timelineLine },
  { selector: '[data-motion="photo"]', recipe: photo },
  { selector: '[data-motion="gallery"]', recipe: gallery },
  { selector: '[data-motion="card"]', recipe: card },
  { selector: '[data-magnetic]', recipe: magnetic },
];
