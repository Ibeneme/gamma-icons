'use client';

import {
  createContext,
  createElement,
  forwardRef,
  useContext,
  useId,
  useMemo,
  type ReactNode,
  type SVGProps,
} from 'react';
import { resolveGradient, resolveStyle, type IconDefaults, type IconNode, type IconStyle } from './core';

export type { IconDefaults, IconElement, IconGradient, IconNode, IconTag, IconVariant } from './core';

export interface IconProps
  extends IconStyle, Omit<SVGProps<SVGSVGElement>, 'ref' | 'dangerouslySetInnerHTML' | keyof IconStyle> {
  /** Accessible name, rendered as an SVG `<title>`. */
  title?: string | undefined;
}

const NO_DEFAULTS: IconDefaults = {};
const IconContext = createContext(NO_DEFAULTS);

/** Defaults for every icon below it. Props on an icon win. */
export function IconProvider({ value, children }: { value: IconDefaults; children?: ReactNode }) {
  const { size, strokeWidth, variant, color } = value;
  // Keyed on the values so an inline `value={{ ... }}` does not re-render every icon.
  const stable = useMemo(() => ({ size, strokeWidth, variant, color }), [size, strokeWidth, variant, color]);
  return <IconContext.Provider value={stable}>{children}</IconContext.Provider>;
}

/** Internal renderer. Use the icons, or `createIcon`. */
export const Icon = forwardRef<SVGSVGElement, IconProps & { node: IconNode }>(function Icon(props, ref) {
  const {
    node, size, color, variant, strokeWidth, absoluteStrokeWidth, secondaryColor, secondaryOpacity, gradient,
    strokeLinecap = 'round', strokeLinejoin = 'round', title, children, ...rest
  } = props;
  const defaults = useContext(IconContext);
  const id = `gi-${useId().replace(/[^\w-]/g, '')}`;
  const resolved = useMemo(() => resolveGradient(gradient), [gradient]);
  const style = resolveStyle(node, props, defaults, resolved, id, 'currentColor');
  const labelled = title || rest['aria-label'] || rest['aria-labelledby'];

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={style.size}
      height={style.size}
      fill="none"
      stroke={style.stroke}
      strokeWidth={style.strokeWidth}
      strokeLinecap={strokeLinecap}
      strokeLinejoin={strokeLinejoin}
      focusable="false"
      {...(labelled ? { role: 'img' } : { 'aria-hidden': true })}
      {...rest}
      ref={ref}
    >
      {title ? <title>{title}</title> : null}
      {style.usesGradient && resolved ? (
        <defs>
          {createElement(
            resolved.radial ? 'radialGradient' : 'linearGradient',
            // User space, not bounding box: a straight line has an empty box and would not be painted.
            { id, gradientUnits: 'userSpaceOnUse', ...(resolved.radial ? { cx: 12, cy: 12, r: 12 } : resolved.coords) },
            resolved.stops.map((stop, index) => <stop key={index} offset={stop.offset} stopColor={stop.color} />),
          )}
        </defs>
      ) : null}
      {style.elements.map(([tag, attributes, tone], index) =>
        createElement(tag, {
          key: index,
          ...attributes,
          ...(tone === 'fill' ? style.fillTone : tone === 'stroke' ? style.strokeTone : undefined),
          ...(style.fixedStroke ? { vectorEffect: 'non-scaling-stroke' } : undefined),
        }),
      )}
      {children}
    </svg>
  );
});
