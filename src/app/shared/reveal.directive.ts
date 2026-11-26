import { Directive } from '@angular/core';

/**
 * Marks an element to reveal on scroll. The animation itself lives in `core/motion.ts`, which
 * finds `[appReveal]` elements in the DOM: sections inside `@defer (hydrate on viewport)` only
 * create their components once on screen, too late for a per-element directive to hide them.
 * Without JavaScript, on the server or with prefers-reduced-motion, the element stays visible.
 */
@Directive({ selector: '[appReveal]' })
export class Reveal {}
