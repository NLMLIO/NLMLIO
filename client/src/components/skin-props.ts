import type { CSSProperties } from 'react';
import { SHOP_ITEMS } from '@nlmlio/shared';

/** 스킨 id별 표에서 값을 찾는다. 스킨이 없거나 이 버전이 모르는 id면 undefined */
export function skinEntry<T>(entries: Readonly<Record<string, T>>, skin?: string): T | undefined {
  return skin !== undefined && Object.hasOwn(entries, skin) ? entries[skin] : undefined;
}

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
