import { Pipe, type PipeTransform } from '@angular/core';
import type { Lang } from '../i18n';

const NBSP = ' ';

/**
 * Formats a figure written once in content (English style, e.g. '30,000+' or '−90%') for the
 * page language. French uses a non-breaking space as thousands separator and before '%'.
 * Exported for unit tests.
 */
export function formatFigure(value: string, lang: Lang): string {
  if (lang !== 'fr') return value;
  return value.replace(/(\d),(?=\d{3}\b)/g, `$1${NBSP}`).replace(/(\d)\s?%/g, `$1${NBSP}%`);
}

@Pipe({ name: 'figure' })
export class FigurePipe implements PipeTransform {
  transform(value: string, lang: Lang): string {
    return formatFigure(value, lang);
  }
}
