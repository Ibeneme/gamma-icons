import { act, cleanup, render } from '@testing-library/react';
import { createRef, Profiler, useState } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import * as library from '../src';
import { Check, Home, IconProvider, Lock, type IconComponent, type IconProps, type IconVariant } from '../src';

const icons = Object.entries(library).filter(([name]) => /^[A-Z]/.test(name) && name !== 'IconProvider') as [string, IconComponent][];
const VARIANTS: IconVariant[] = ['outline', 'solid', 'duotone', 'gradient'];
const two = { colors: ['#f00', '#00f'] };

let problems: unknown[][];
beforeEach(() => {
  problems = [];
  vi.spyOn(console, 'error').mockImplementation((...args) => void problems.push(args));
  vi.spyOn(console, 'warn').mockImplementation((...args) => void problems.push(args));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  expect(problems).toEqual([]);
});

const svgOf = (props: IconProps = {}, Component = Home) => {
  const svg = render(<Component {...props} />).container.querySelector('svg');
  if (!svg) throw new Error('no svg');
  return svg;
};

describe('variants', () => {
  it('ships 16 named icons', () => {
    expect(icons).toHaveLength(16);
    for (const [name, Component] of icons) expect(Component.displayName).toBe(name);
  });

  it.each(icons)('%s renders cleanly in every variant', (_, Component) => {
    for (const variant of VARIANTS) for (const applyTo of ['stroke', 'fill', 'both'] as const) {
      const svg = svgOf({ variant, gradient: { ...two, applyTo } }, Component);
      expect(svg.querySelector('path, circle, rect, polygon, polyline')).not.toBeNull();
      expect(svg.outerHTML).not.toMatch(/NaN|undefined|null/);
      const painted = svg.outerHTML.includes('url(#');
      expect(painted).toBe(variant === 'gradient');
      if (variant === 'duotone') expect(svg.innerHTML).toMatch(/(fill|stroke)-opacity="0.3"/);
      if (variant === 'solid') expect(svg.innerHTML).toContain('fill="currentColor"');
      if (variant === 'outline') expect(svg.innerHTML).not.toContain('fill=');
    }
  });

  it('applies duotone colours, and ignores an unusable opacity', () => {
    const area = svgOf({ variant: 'duotone', color: 'red', secondaryColor: 'blue', secondaryOpacity: 0.5 }).querySelector('path');
    expect(area?.getAttribute('fill')).toBe('blue');
    expect(area?.getAttribute('fill-opacity')).toBe('0.5');
    expect(svgOf({ variant: 'duotone', secondaryOpacity: NaN }).innerHTML).toContain('fill-opacity="0.3"');
    expect(svgOf({ variant: 'duotone', secondaryColor: 'blue' }, Check).querySelector('path')?.getAttribute('stroke')).toBe('blue');
  });

  it('paints the gradient where applyTo says', () => {
    const stroke = svgOf({ gradient: two });
    expect(stroke.getAttribute('stroke')).toMatch(/^url/);
    expect(stroke.querySelector('path')?.hasAttribute('fill')).toBe(false);
    const fill = svgOf({ gradient: { ...two, applyTo: 'fill' } });
    expect(fill.getAttribute('stroke')).toBe('currentColor');
    expect(fill.querySelector('path')?.getAttribute('fill')).toMatch(/^url/);
    const both = svgOf({ gradient: { ...two, applyTo: 'both', type: 'radial' } });
    expect(both.getAttribute('stroke')).toMatch(/^url/);
    expect(both.querySelector('path')?.getAttribute('fill')).toMatch(/^url/);
    expect(both.querySelector('radialGradient')).not.toBeNull();
  });

  it('lets an explicit variant beat the gradient prop', () => {
    expect(svgOf({ variant: 'outline', gradient: two }).querySelector('defs')).toBeNull();
  });
});

describe('props', () => {
  it('has the documented defaults', () => {
    const svg = svgOf();
    for (const [name, value] of Object.entries({ width: '24', height: '24', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', viewBox: '0 0 24 24' }))
      expect(svg.getAttribute(name)).toBe(value);
  });

  it('passes through SVG props, handlers and refs', () => {
    const ref = createRef<SVGSVGElement>();
    const onClick = vi.fn();
    const { container } = render(<Home ref={ref} className="text-blue-500" style={{ opacity: 0.5 }} onClick={onClick} data-x="1" strokeLinecap="butt" strokeLinejoin="bevel" />);
    const svg = container.querySelector('svg');
    expect(ref.current).toBe(svg);
    svg?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(svg?.outerHTML).toMatch(/class="text-blue-500"/);
    expect(svg?.getAttribute('stroke-linecap')).toBe('butt');
    expect(svg?.getAttribute('stroke-linejoin')).toBe('bevel');
    expect(svg?.getAttribute('data-x')).toBe('1');
  });

  it.each([
    [{ size: 48 }, '1'], [{ size: 12 }, '4'], [{ size: '48px', strokeWidth: 3 }, '1.5'], [{ size: 0 }, '2'],
  ])('absoluteStrokeWidth %j', (props, expected) => {
    expect(svgOf({ ...props, absoluteStrokeWidth: true }).getAttribute('stroke-width')).toBe(expected);
  });

  it('holds the stroke for relative sizes too', () => {
    const svg = svgOf({ size: '2rem', absoluteStrokeWidth: true });
    expect(svg.getAttribute('width')).toBe('2rem');
    expect(svg.querySelector('path')?.getAttribute('vector-effect')).toBe('non-scaling-stroke');
  });

  it.each([
    [{ size: 0 }, '0', '2'], [{ size: -10 }, '24', '2'], [{ size: NaN }, '24', '2'], [{ size: Infinity }, '24', '2'],
    [{ size: 'big!' }, '24', '2'], [{ size: '2rem' }, '2rem', '2'], [{ strokeWidth: 0 }, '24', '0'], [{ strokeWidth: NaN }, '24', '2'], [{ strokeWidth: '1.5' }, '24', '1.5'],
  ])('survives %j', (props, size, strokeWidth) => {
    const svg = svgOf(props);
    expect([svg.getAttribute('width'), svg.getAttribute('stroke-width')]).toEqual([size, strokeWidth]);
  });

  it('does not pollute prototypes through spread props', () => {
    render(<Home {...JSON.parse('{"__proto__":{"data-polluted":"1"},"data-y":"1"}')} />);
    expect(({} as Record<string, unknown>)['data-polluted']).toBeUndefined();
  });

  it('merges provider defaults under icon props', () => {
    const { container } = render(<IconProvider value={{ size: 32, strokeWidth: 1, variant: 'solid', color: 'red' }}><Home /><Home size={16} variant="outline" color="blue" /></IconProvider>);
    const [first, second] = [...container.querySelectorAll('svg')];
    expect([first?.getAttribute('width'), first?.getAttribute('stroke'), first?.getAttribute('stroke-width')]).toEqual(['32', 'red', '1']);
    expect(first?.innerHTML).toContain('fill="red"');
    expect([second?.getAttribute('width'), second?.getAttribute('stroke')]).toEqual(['16', 'blue']);
    expect(second?.innerHTML).not.toContain('fill=');
  });
});

describe('accessibility', () => {
  it('hides decorative icons and exposes labelled ones', () => {
    const plain = svgOf();
    expect([plain.getAttribute('aria-hidden'), plain.getAttribute('focusable'), plain.getAttribute('role')]).toEqual(['true', 'false', null]);
    for (const props of [{ 'aria-label': 'Home' }, { title: 'Home' }]) {
      const svg = svgOf(props);
      expect([svg.getAttribute('aria-hidden'), svg.getAttribute('role')]).toEqual([null, 'img']);
    }
    expect(svgOf({ title: 'Home' }).querySelector('title')?.textContent).toBe('Home');
  });
});

describe('gradients', () => {
  const idsOf = (root: ParentNode) => [...root.querySelectorAll('linearGradient')].map((element) => element.id);

  it('gives every icon its own safe id, which survives a sibling unmounting', () => {
    const { container, rerender } = render(<><Home key="a" gradient={two} /><Lock key="b" gradient={two} /></>);
    const [first, second] = idsOf(container);
    expect(first).not.toBe(second);
    for (const id of [first, second]) expect(id).toMatch(/^[\w-]+$/);
    rerender(<><Lock key="b" gradient={two} /></>);
    expect(idsOf(container)).toEqual([second]);
    expect(container.querySelector('svg')?.getAttribute('stroke')).toBe(`url(#${second})`);
  });

  it('falls back when there are too few colours', () => {
    for (const props of [{ gradient: { colors: [] } }, { variant: 'gradient' as const }]) {
      expect(svgOf(props).querySelector('defs')).toBeNull();
      expect(svgOf(props).getAttribute('stroke')).toBe('currentColor');
    }
    const flat = svgOf({ gradient: { colors: ['#f00'] } });
    expect([flat.getAttribute('stroke'), flat.querySelector('defs')]).toEqual(['#f00', null]);
  });

  it('hydrates server markup without a mismatch', async () => {
    const app = <IconProvider value={{ size: 20 }}><Home gradient={two} /><Lock variant="duotone" title="Lock" /><Home gradient={{ ...two, type: 'radial' }} /></IconProvider>;
    const container = document.createElement('div');
    container.innerHTML = renderToString(app);
    const before = container.innerHTML;
    const recovered = vi.fn();
    const root = await act(async () => hydrateRoot(container, app, { onRecoverableError: recovered }));
    expect(recovered).not.toHaveBeenCalled();
    expect(container.innerHTML).toBe(before);
    await act(async () => root.unmount());
  });
});

describe('performance', () => {
  it('does not re-render icons when only the parent, or an inline provider value, changes', () => {
    const onRender = vi.fn();
    let bump: () => void = () => undefined;
    const icon = <Profiler id="icon" onRender={onRender}><Home /></Profiler>;
    function Parent() {
      const [count, setCount] = useState(0);
      bump = () => setCount(count + 1);
      return <IconProvider value={{ size: 20 }}>{icon}</IconProvider>;
    }
    render(<Parent />);
    act(() => bump());
    expect(onRender).toHaveBeenCalledTimes(1);
  });

  it('renders 1,000 gradient icons quickly', () => {
    const list = Array.from({ length: 1000 }, (_, index) => {
      const Component = (icons[index % icons.length] as [string, IconComponent])[1];
      return <Component key={index} gradient={two} />;
    });
    renderToString(<>{list}</>); // warm up
    const start = performance.now();
    renderToString(<>{list}</>);
    const server = performance.now() - start;
    const mount = performance.now();
    const { container } = render(<>{list}</>);
    const client = performance.now() - mount;
    expect(new Set([...container.querySelectorAll('linearGradient')].map((element) => element.id)).size).toBe(1000);
    process.stdout.write(`1,000 gradient icons: ${server.toFixed(0)} ms on the server, ${client.toFixed(0)} ms mounting in jsdom\n`);
    // Generous on purpose: this catches a blow-up, not a slow CI machine.
    expect(server).toBeLessThan(500);
    expect(client).toBeLessThan(3000);
  });
});
