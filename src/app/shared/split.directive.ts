import { Directive, ElementRef, Injector, type OnChanges, type SimpleChanges, afterNextRender, inject, input } from '@angular/core';
import { Motion } from '../core/motion/motion';

/** `reveal`: lines rise out of a mask on entry (headings). `scrub`: words light up with the scroll (long text). */
export type SplitMode = 'reveal' | 'scrub';

/**
 * Renders a (translated) string that the motion layer may split into lines or words with GSAP
 * SplitText: `<h2 [appSplit]="dict().headings.work"></h2>`. The host must have no other content.
 *
 * The text goes through the host `textContent`, never through an interpolation: SplitText replaces
 * the element's children, so an interpolation would go on updating a detached text node and the
 * heading would stay in the previous language. On a language switch the split is reverted first
 * (inputs change before host bindings are applied), then Angular sets the new text and the element
 * is wired again, without replaying a reveal that already played (it is on screen by then).
 *
 * The server and visitors without JavaScript or with reduced motion get the plain text.
 */
@Directive({
  selector: '[appSplit]',
  host: {
    '[textContent]': 'text()',
    '[attr.data-split]': 'mode()',
  },
})
export class Split implements OnChanges {
  readonly text = input.required<string>({ alias: 'appSplit' });
  readonly mode = input<SplitMode>('reveal', { alias: 'appSplitMode' });

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly motion = inject(Motion);
  private readonly injector = inject(Injector);

  ngOnChanges(changes: SimpleChanges): void {
    const text = changes['text'];
    if (!text || text.firstChange) return;
    this.motion.release(this.el);
    afterNextRender(() => this.motion.wire(this.el), { injector: this.injector });
  }
}
