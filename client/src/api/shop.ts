import type { CosmeticCategory, ShopState } from '@nlmlio/shared';
import { api } from './http';

export function purchaseItem(itemId: string) {
  return api<ShopState>('/shop/purchase', { method: 'POST', body: JSON.stringify({ itemId }) });
}

export function equipItem(category: CosmeticCategory, itemId: string | null) {
  return api<ShopState>('/shop/equip', {
    method: 'POST',
    body: JSON.stringify({ category, itemId }),
  });
}
