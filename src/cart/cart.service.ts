import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AddCartItemDto } from './dto/add-cart-item.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';
import { ApplyCouponDto } from './dto/apply-coupon.dto';
import { validateAndComputeDiscount } from '../common/utils/coupon.util';

const CART_ITEM_INCLUDE = {
  product: true,
  variant: true,
} as const;

@Injectable()
export class CartService {
  constructor(private prisma: PrismaService) {}

  private itemUnitPrice(item: {
    product: { price: number; discountPrice: number | null };
    variant: { priceOverride: number | null } | null;
  }) {
    if (item.variant?.priceOverride != null) return item.variant.priceOverride;
    return item.product.discountPrice ?? item.product.price;
  }

  async getOrCreateCart(userId: string) {
    let cart = await this.prisma.cart.findUnique({
      where: { userId },
      include: { items: { include: CART_ITEM_INCLUDE } },
    });
    if (!cart) {
      cart = await this.prisma.cart.create({
        data: { userId },
        include: { items: { include: CART_ITEM_INCLUDE } },
      });
    }
    return cart;
  }

  private summarize(cart: {
    items: Array<{
      quantity: number;
      product: { price: number; discountPrice: number | null };
      variant: { priceOverride: number | null } | null;
    }>;
  }) {
    const subtotal = cart.items.reduce(
      (sum, item) => sum + this.itemUnitPrice(item) * item.quantity,
      0,
    );
    return { subtotal };
  }

  async getCart(userId: string) {
    const cart = await this.getOrCreateCart(userId);
    const { subtotal } = this.summarize(cart);
    return { ...cart, subtotal, total: subtotal };
  }

  async addItem(userId: string, dto: AddCartItemDto) {
    const product = await this.prisma.product.findUnique({
      where: { id: dto.productId },
    });
    if (!product) throw new NotFoundException('Product not found');

    if (dto.variantId) {
      const variant = await this.prisma.productVariant.findUnique({
        where: { id: dto.variantId },
      });
      if (!variant || variant.productId !== dto.productId) {
        throw new NotFoundException('Product variant not found');
      }
    }

    const cart = await this.getOrCreateCart(userId);

    const existing = await this.prisma.cartItem.findFirst({
      where: {
        cartId: cart.id,
        productId: dto.productId,
        variantId: dto.variantId ?? null,
      },
    });

    if (existing) {
      await this.prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: existing.quantity + dto.quantity },
      });
    } else {
      await this.prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId: dto.productId,
          variantId: dto.variantId,
          quantity: dto.quantity,
        },
      });
    }

    return this.getCart(userId);
  }

  private async assertOwnedItem(userId: string, itemId: string) {
    const item = await this.prisma.cartItem.findUnique({
      where: { id: itemId },
      include: { cart: true },
    });
    if (!item) throw new NotFoundException('Cart item not found');
    if (item.cart.userId !== userId) {
      throw new ForbiddenException('You do not own this cart item');
    }
    return item;
  }

  async updateItem(userId: string, itemId: string, dto: UpdateCartItemDto) {
    await this.assertOwnedItem(userId, itemId);
    await this.prisma.cartItem.update({
      where: { id: itemId },
      data: { quantity: dto.quantity },
    });
    return this.getCart(userId);
  }

  async removeItem(userId: string, itemId: string) {
    await this.assertOwnedItem(userId, itemId);
    await this.prisma.cartItem.delete({ where: { id: itemId } });
    return this.getCart(userId);
  }

  async applyCoupon(userId: string, dto: ApplyCouponDto) {
    const cart = await this.getOrCreateCart(userId);
    if (cart.items.length === 0) {
      throw new BadRequestException('Cart is empty');
    }
    const { subtotal } = this.summarize(cart);

    const coupon = await this.prisma.coupon.findUnique({
      where: { code: dto.code },
    });
    const discount = validateAndComputeDiscount(coupon, subtotal);
    const total = subtotal - discount;

    return {
      ...cart,
      subtotal,
      discount,
      total,
      couponCode: coupon!.code,
    };
  }
}
