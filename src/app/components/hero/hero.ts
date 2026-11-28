import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { profile } from '../../content/profile';
import { LANGS, type Dictionary, type Lang } from '../../i18n';
import { PerspectiveGrid } from '../perspective-grid/perspective-grid';
import { TerrainCanvas } from '../terrain-canvas/terrain-canvas';

@Component({
  selector: 'app-hero',
  imports: [RouterLink, TerrainCanvas, PerspectiveGrid],
  templateUrl: './hero.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Hero {
  readonly lang = input.required<Lang>();
  readonly dict = input.required<Dictionary>();
  protected readonly profile = profile;
  protected readonly langs = LANGS;
  /** The name rises word by word (styles.css `.word-mask`). */
  protected readonly nameWords = profile.name.split(' ');

  /** "Download CV in English (EN, PDF)": keeps the visible "en" / "fr" in the accessible name. */
  protected cvLabel(cvLang: Lang): string {
    const a11y = this.dict().a11y;
    return `${a11y.downloadCv} ${a11y.langNames[cvLang]} (${cvLang.toUpperCase()}, PDF)`;
  }
}
