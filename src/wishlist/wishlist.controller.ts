import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { WishlistService } from './wishlist.service';
import { AddWishlistItemDto } from './dto/add-wishlist-item.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { CurrentUserPayload } from '../common/decorators/current-user.decorator';

@Controller('wishlist')
@UseGuards(JwtAuthGuard)
export class WishlistController {
  constructor(private readonly wishlistService: WishlistService) {}

  @Get()
  findAll(@CurrentUser() user: CurrentUserPayload) {
    return this.wishlistService.findAll(user.userId);
  }

  @Post('items')
  add(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: AddWishlistItemDto,
  ) {
    return this.wishlistService.add(user.userId, dto.productId);
  }

  @Delete('items/:productId')
  remove(
    @CurrentUser() user: CurrentUserPayload,
    @Param('productId') productId: string,
  ) {
    return this.wishlistService.remove(user.userId, productId);
  }
}
