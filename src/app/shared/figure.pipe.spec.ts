import { formatFigure } from './figure.pipe';

describe('formatFigure', () => {
  it('keeps the English figures as written', () => {
    expect(formatFigure('30,000+', 'en')).toBe('30,000+');
    expect(formatFigure('−90%', 'en')).toBe('−90%');
  });

  it('uses non-breaking spaces in French', () => {
    expect(formatFigure('30,000+', 'fr')).toBe('30 000+');
    expect(formatFigure('1,250,000', 'fr')).toBe('1 250 000');
    expect(formatFigure('−90%', 'fr')).toBe('−90 %');
  });

  it('leaves other figures untouched', () => {
    for (const value of ['20+', '#2', '≈364', '30+ h', '340+']) expect(formatFigure(value, 'fr')).toBe(value);
  });
});
