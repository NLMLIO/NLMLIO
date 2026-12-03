import { Body, Controller, Get, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { AccessGuard } from '../../common/security/access.guard';
import type { AuthenticatedRequest } from '../../common/security/access.guard';
import { ShopService } from './shop.service';
import { EquipCosmeticDto, PurchaseCosmeticDto } from './shop.dto';

@Controller('shop')
@UseGuards(AccessGuard)
export class ShopController {
  constructor(private readonly shop: ShopService) {}

  @Get()
  state(@Req() request: AuthenticatedRequest) {
    return this.shop.state(request.account.id);
  }

  @Post('purchase')
  @HttpCode(200)
  purchase(@Req() request: AuthenticatedRequest, @Body() input: PurchaseCosmeticDto) {
    return this.shop.purchase(request.account.id, input.itemId);
  }

  @Post('equip')
  @HttpCode(200)
  equip(@Req() request: AuthenticatedRequest, @Body() input: EquipCosmeticDto) {
    return this.shop.equip(request.account.id, input.category, input.itemId);
  }
}
