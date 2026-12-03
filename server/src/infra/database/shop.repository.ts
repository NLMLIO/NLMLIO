import { Injectable } from '@nestjs/common';
import { ErrorCode, toEquippedCosmetics } from '@nlmlio/shared';
import type { CosmeticCategory, ShopState } from '@nlmlio/shared';
import { appError } from '../../common/app-error';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from './prisma.service';

@Injectable()
export class ShopRepository {
  constructor(private readonly prisma: PrismaService) {}

  state(userId: number): Promise<ShopState> {
    return this.prisma.$transaction((tx) => this.read(tx, userId), {
      isolationLevel: 'RepeatableRead',
    });
  }

  purchase(userId: number, itemId: string, price: number): Promise<ShopState> {
    return this.prisma.$transaction(async (tx) => {
      await this.lock(tx, userId);
      const state = await this.read(tx, userId);
      if (state.owned.includes(itemId)) return state;
      if (state.balance < price) throw appError(ErrorCode.SHOP_INSUFFICIENT_FUNDS);
      await tx.user.update({ where: { id: userId }, data: { coins: { decrement: price } } });
      await tx.ownedCosmetic.create({ data: { userId, itemId } });
      return this.read(tx, userId);
    });
  }

  equip(userId: number, category: CosmeticCategory, itemId: string | null): Promise<ShopState> {
    return this.prisma.$transaction(async (tx) => {
      await this.lock(tx, userId);
      const state = await this.read(tx, userId);
      if (itemId === null) delete state.equipped[category];
      else {
        if (!state.owned.includes(itemId)) throw appError(ErrorCode.SHOP_NOT_OWNED);
        state.equipped[category] = itemId;
      }
      await tx.user.update({ where: { id: userId }, data: { equipped: state.equipped } });
      return state;
    });
  }

  /** 구매·장착과 게임 정산의 잔액 변경은 같은 사용자 행에서 직렬화한다. */
  private async lock(tx: Prisma.TransactionClient, userId: number) {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
  }

  private async read(tx: Prisma.TransactionClient, userId: number): Promise<ShopState> {
    const account = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        coins: true,
        equipped: true,
        ownedCosmetics: { select: { itemId: true }, orderBy: { itemId: 'asc' } },
      },
    });
    return {
      balance: account.coins,
      equipped: toEquippedCosmetics(account.equipped),
      owned: account.ownedCosmetics.map((row) => row.itemId),
    };
  }
}
