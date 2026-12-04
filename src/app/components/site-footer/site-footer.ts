import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { profile } from '../../content/profile';
import { Analytics } from '../../core/analytics';
import type { Dictionary, Lang } from '../../i18n';
import { ConsentBanner } from '../consent-banner/consent-banner';

@Component({
  selector: 'app-site-footer',
  imports: [RouterLink, ConsentBanner],
  template: `
    <footer class="border-t border-line-2">
      <div class="page-x flex flex-wrap justify-between gap-3 py-7 font-mono text-xs text-mute">
        <span>© {{ year }} {{ profile.name }} · {{ dict().footer.location }}</span>
        <span class="flex flex-wrap gap-x-5 gap-y-2">
          <button type="button" (click)="analytics.reset()" class="cursor-pointer bg-transparent p-0 font-mono text-xs text-mute hover:text-fg">
            {{ dict().consent.settings }}
          </button>
          @if (mode() === 'case') {
            <a [href]="'mailto:' + profile.email">{{ profile.email }}</a>
          } @else {
            <a [routerLink]="['/', lang()]">{{ dict().footer.backToTop }} ↑</a>
          }
        </span>
      </div>
    </footer>
    <app-consent-banner [dict]="dict()" />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteFooter {
  protected readonly analytics = inject(Analytics);
  readonly lang = input.required<Lang>();
  readonly dict = input.required<Dictionary>();
  readonly mode = input<'home' | 'case'>('home');
  protected readonly profile = profile;
  protected readonly year = new Date().getFullYear();
}
