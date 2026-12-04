import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Analytics } from './analytics';

const gtagScript = (): Element | null => document.querySelector('script[src*="googletagmanager.com"]');

describe('Analytics', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => TestBed.resetTestingModule());

  it('asks for consent until the visitor chooses', () => {
    const analytics = TestBed.inject(Analytics);
    analytics.init();
    expect(analytics.consent()).toBeNull();
  });

  it('remembers an accepted or declined choice', () => {
    const analytics = TestBed.inject(Analytics);
    analytics.init();
    analytics.grant();
    expect(localStorage.getItem('analytics-consent')).toBe('granted');
    analytics.deny();
    expect(analytics.consent()).toBe('denied');

    TestBed.resetTestingModule();
    const next = TestBed.inject(Analytics);
    next.init();
    expect(next.consent()).toBe('denied');
  });

  it('asks again after a reset', () => {
    const analytics = TestBed.inject(Analytics);
    analytics.init();
    analytics.grant();
    analytics.reset();
    expect(analytics.consent()).toBeNull();
    expect(localStorage.getItem('analytics-consent')).toBeNull();
  });

  it('removes Google Analytics cookies when consent is withdrawn', () => {
    document.cookie = '_ga=GA1.1.123; path=/';
    TestBed.inject(Analytics).deny();
    expect(document.cookie).not.toContain('_ga=');
  });

  it('loads nothing outside the production host, even with consent', () => {
    const analytics = TestBed.inject(Analytics);
    analytics.init();
    analytics.grant();
    expect(window.location.hostname).not.toBe('soufiane-aloui-elidrissi.vercel.app');
    expect(gtagScript()).toBeNull();
  });

  it('does nothing on the server', () => {
    TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
    const analytics = TestBed.inject(Analytics);
    analytics.init();
    expect(analytics.consent()).toBeNull();
    expect(gtagScript()).toBeNull();
  });
});
