import { IsIn, IsString, MaxLength, ValidateIf } from 'class-validator';
import { COSMETIC_CATEGORIES } from '@nlmlio/shared';
import type { CosmeticCategory } from '@nlmlio/shared';

export class PurchaseCosmeticDto {
  @IsString()
  @MaxLength(64)
  itemId!: string;
}

export class EquipCosmeticDto {
  @IsIn(COSMETIC_CATEGORIES)
  category!: CosmeticCategory;

  @ValidateIf((_object, value) => value !== null)
  @IsString()
  @MaxLength(64)
  itemId!: string | null;
}
