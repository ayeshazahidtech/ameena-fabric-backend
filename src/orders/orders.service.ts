import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrderStatus, Prisma, ProductVariant } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { QueryOrdersDto } from './dto/query-orders.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { validateAndComputeDiscount } from '../common/utils/coupon.util';

const ORDER_INCLUDE = { items: true } as const;

@Injectable()
export class OrdersService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, dto: CreateOrderDto) {
    const address = await this.prisma.address.findUnique({
      where: { id: dto.addressId },
    });
    if (!address) throw new NotFoundException('Address not found');
    if (address.userId !== userId) {
      throw new ForbiddenException('You do not own this address');
    }

    const orderItemsData: Prisma.OrderItemUncheckedCreateWithoutOrderInput[] =
      [];
    let subtotal = 0;

    for (const line of dto.items) {
      const product = await this.prisma.product.findUnique({
        where: { id: line.productId },
      });
      if (!product) {
        throw new NotFoundException(`Product ${line.productId} not found`);
      }

      let variant: ProductVariant | null = null;
      if (line.variantId) {
        variant = await this.prisma.productVariant.findUnique({
          where: { id: line.variantId },
        });
        if (!variant || variant.productId !== line.productId) {
          throw new NotFoundException(
            `Variant ${line.variantId} not found for product ${product.name}`,
          );
        }
      }

      const availableStock = variant ? variant.stockQty : product.stock;
      if (availableStock < line.quantity) {
        throw new BadRequestException(
          `Insufficient stock for ${product.name}`,
        );
      }

      const unitPrice =
        variant?.priceOverride ?? product.discountPrice ?? product.price;

      orderItemsData.push({
        productId: product.id,
        variantId: variant?.id,
        name: product.name,
        image: product.images[0] ?? '',
        price: unitPrice,
        quantity: line.quantity,
      });

      subtotal += unitPrice * line.quantity;
    }

    let discount = 0;
    if (dto.couponCode) {
      const coupon = await this.prisma.coupon.findUnique({
        where: { code: dto.couponCode },
      });
      discount = validateAndComputeDiscount(coupon, subtotal);
    }

    const shipping = 0;
    const total = subtotal - discount + shipping;

    const order = await this.prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          userId,
          status: OrderStatus.CONFIRMED,
          subtotal,
          discount,
          shipping,
          total,
          addressId: address.id,
          fullName: address.fullName,
          line1: address.line1,
          line2: address.line2,
          city: address.city,
          state: address.state,
          postalCode: address.postalCode,
          country: address.country,
          phone: address.phone,
          couponCode: dto.couponCode,
          items: { create: orderItemsData },
        },
        include: ORDER_INCLUDE,
      });

      for (const line of dto.items) {
        if (line.variantId) {
          await tx.productVariant.update({
            where: { id: line.variantId },
            data: { stockQty: { decrement: line.quantity } },
          });
        }
        await tx.product.update({
          where: { id: line.productId },
          data: { stock: { decrement: line.quantity } },
        });
      }

      const cart = await tx.cart.findUnique({ where: { userId } });
      if (cart) {
        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      }

      return created;
    });

    return order;
  }

  async findAllForUser(userId: string, query: QueryOrdersDto) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const limit = query.limit && query.limit > 0 ? query.limit : 10;

    const where: Prisma.OrderWhereInput = { userId };
    if (query.status) where.status = query.status;

    const [data, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        include: ORDER_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async findOne(orderId: string, userId: string, role: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: ORDER_INCLUDE,
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.userId !== userId && role !== 'ADMIN') {
      throw new ForbiddenException('You cannot access this order');
    }
    return order;
  }

  async updateStatus(orderId: string, dto: UpdateOrderStatusDto) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });
    if (!order) throw new NotFoundException('Order not found');
    return this.prisma.order.update({
      where: { id: orderId },
      data: { status: dto.status },
      include: ORDER_INCLUDE,
    });
  }
}
