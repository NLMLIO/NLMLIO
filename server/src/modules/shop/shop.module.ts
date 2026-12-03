import { Module } from '@nestjs/common';
import { SecurityModule } from '../../common/security/security.module';
import { ShopRepository } from '../../infra/database/shop.repository';
import { RoomModule } from '../room/room.module';
import { ShopController } from './shop.controller';
import { ShopService } from './shop.service';

@Module({
  imports: [SecurityModule, RoomModule],
  controllers: [ShopController],
  providers: [ShopService, ShopRepository],
})
export class ShopModule {}
