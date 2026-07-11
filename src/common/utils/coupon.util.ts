import { BadRequestException } from '@nestjs/common';
import { Coupon, CouponType } from '@prisma/client';

export function validateAndComputeDiscount(
  coupon: Coupon | null,
  subtotal: number,
): number {
  if (!coupon) {
    throw new BadRequestException('Invalid coupon code');
  }
  if (!coupon.isActive) {
    throw new BadRequestException('This coupon is no longer active');
  }
  if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) {
    throw new BadRequestException('This coupon has expired');
  }
  if (coupon.minOrderAmount && subtotal < coupon.minOrderAmount) {
    throw new BadRequestException(
      `This coupon requires a minimum order amount of ${coupon.minOrderAmount}`,
    );
  }

  if (coupon.type === CouponType.PERCENT) {
    return Math.min(subtotal, (subtotal * coupon.value) / 100);
  }
  // FIXED
  return Math.min(subtotal, coupon.value);
}
