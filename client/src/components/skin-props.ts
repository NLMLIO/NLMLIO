import type { CSSProperties } from 'react';
import { SHOP_ITEMS } from '@nlmlio/shared';

export function skinProps(id?: string, baseStyle?: CSSProperties) {
  const item = id && SHOP_ITEMS.find((entry) => entry.id === id);
  return item
    ? {
        'data-skin': item.id,
        style: {
          ...baseStyle,
          '--skin-color': item.color,
          '--skin-accent': item.accent,
        } as CSSProperties,
      }
    : { style: baseStyle };
}
