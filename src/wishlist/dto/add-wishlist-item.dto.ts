import { IsNotEmpty, IsString } from 'class-validator';

export class AddWishlistItemDto {
  @IsNotEmpty()
  @IsString()
  productId: string;
}
