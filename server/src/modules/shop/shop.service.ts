import { Injectable } from '@nestjs/common';
import { ErrorCode, SHOP_ITEMS } from '@nlmlio/shared';
import type { CosmeticCategory } from '@nlmlio/shared';
import { appError } from '../../common/app-error';
import { ShopRepository } from '../../infra/database/shop.repository';
import { RoomService } from '../room/room.service';

@Injectable()
export class ShopService {
  constructor(
    private readonly shop: ShopRepository,
    private readonly rooms: RoomService,
  ) {}

  state(userId: number) {
    return this.shop.state(userId);
  }

  purchase(userId: number, itemId: string) {
    const item = SHOP_ITEMS.find((entry) => entry.id === itemId);
    if (!item) throw appError(ErrorCode.VALIDATION_FAILED);
    return this.shop.purchase(userId, itemId, item.price);
  }

  async equip(userId: number, category: CosmeticCategory, itemId: string | null) {
    if (
      itemId !== null &&
      !SHOP_ITEMS.some((item) => item.id === itemId && item.category === category)
    )
      throw appError(ErrorCode.VALIDATION_FAILED);
    const state = await this.shop.equip(userId, category, itemId);
    this.rooms.updateCosmetics(userId, state.equipped);
    return state;
  }
}
