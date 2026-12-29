import { createElement, forwardRef, memo, type ForwardRefExoticComponent, type RefAttributes } from 'react';
import { Icon, type IconNode, type IconProps } from './client';

export type IconComponent = ForwardRefExoticComponent<IconProps & RefAttributes<SVGSVGElement>>;

// No hooks here, so server components can import icons and only `Icon` runs on the client.
export function createIcon(name: string, node: IconNode): IconComponent {
  const Component = memo(
    forwardRef<SVGSVGElement, IconProps>((props, ref) => createElement(Icon, { ...props, ref, node })),
  );
  Component.displayName = name;
  return Component;
}
