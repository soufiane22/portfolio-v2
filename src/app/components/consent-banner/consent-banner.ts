import { ChangeDetectionStrategy, Component, afterNextRender, computed, inject, input, signal } from '@angular/core';
import { Analytics } from '../../core/analytics';
import type { Dictionary } from '../../i18n';

/**
 * Analytics consent banner. Shown only in the browser, after hydration (the choice lives in
 * localStorage, which the prerendered HTML cannot know), until the visitor accepts or declines.
 * Both buttons look the same: declining must be as easy as accepting (CNIL).
 */
@Component({
  selector: 'app-consent-banner',
  template: `
    @if (visible()) {
      <section
        role="region"
        [attr.aria-label]="dict().consent.label"
        class="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-xl flex-col gap-4 rounded-2xl border border-line bg-hdr p-5 text-sm leading-relaxed text-fg-2 shadow-lg backdrop-blur-md sm:flex-row sm:items-center"
      >
        <p class="m-0 flex-1">{{ dict().consent.text }}</p>
        <div class="flex shrink-0 gap-2">
          <button type="button" (click)="analytics.deny()" [class]="buttonClass">{{ dict().consent.decline }}</button>
          <button type="button" (click)="analytics.grant()" [class]="buttonClass">{{ dict().consent.accept }}</button>
        </div>
      </section>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConsentBanner {
  protected readonly analytics = inject(Analytics);
  readonly dict = input.required<Dictionary>();

  private readonly hydrated = signal(false);
  protected readonly visible = computed(() => this.hydrated() && this.analytics.consent() === null);
  protected readonly buttonClass =
    'cursor-pointer rounded-full border border-line bg-transparent px-4.5 py-2 font-medium text-fg hover:border-accent';

  constructor() {
    afterNextRender(() => this.hydrated.set(true));
  }
}
