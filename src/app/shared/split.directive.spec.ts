import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Motion } from '../core/motion/motion';
import { Split, type SplitMode } from './split.directive';

@Component({
  imports: [Split],
  template: `<h2 [appSplit]="text()" [appSplitMode]="mode()"></h2>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly text = signal('Selected work');
  readonly mode = signal<SplitMode>('reveal');
}

describe('Split', () => {
  let release: ReturnType<typeof vi.fn>;
  let wire: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    release = vi.fn();
    wire = vi.fn();
    TestBed.configureTestingModule({ imports: [Host], providers: [{ provide: Motion, useValue: { release, wire } }] });
  });

  async function render(): Promise<{ host: Host; h2: HTMLElement; stable: () => Promise<void> }> {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const h2 = (fixture.nativeElement as HTMLElement).querySelector('h2') as HTMLElement;
    return { host: fixture.componentInstance, h2, stable: () => fixture.whenStable() };
  }

  it('renders the text as plain content, marked for the motion layer', async () => {
    const { h2 } = await render();
    expect(h2.textContent).toBe('Selected work');
    expect(h2.children).toHaveLength(0);
    expect(h2.getAttribute('data-split')).toBe('reveal');
    expect(release).not.toHaveBeenCalled();
  });

  it('exposes the scrub mode', async () => {
    const { host, h2, stable } = await render();
    host.mode.set('scrub');
    await stable();
    expect(h2.getAttribute('data-split')).toBe('scrub');
  });

  it('shows the new language even after the element was split', async () => {
    const { host, h2, stable } = await render();
    // What SplitText does: the text node Angular would have kept is replaced by line wrappers.
    h2.innerHTML = '<div class="split-line-mask"><div class="split-line">Selected work</div></div>';
    host.text.set('Projets choisis');
    await stable();
    expect(h2.textContent).toBe('Projets choisis');
    expect(h2.querySelector('.split-line')).toBeNull();
  });

  it('releases the split before the text changes, then wires the element again', async () => {
    const { host, h2, stable } = await render();
    let textWhenReleased: string | null = null;
    release.mockImplementation(() => (textWhenReleased = h2.textContent));
    host.text.set('Projets choisis');
    await stable();
    expect(release).toHaveBeenCalledExactlyOnceWith(h2);
    expect(textWhenReleased).toBe('Selected work');
    expect(wire).toHaveBeenCalledExactlyOnceWith(h2);
  });
});
