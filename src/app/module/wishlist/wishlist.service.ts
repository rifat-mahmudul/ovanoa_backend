import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { PUBLIC_USER_SELECT } from 'src/app/helper/safeUser';

@Injectable()
export class WishlistService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyWishlist(userId: string) {
    return this.prisma.wishlist.findMany({
      where: { userId },
      include: {
        product: {
          include: {
            category: { select: { id: true, title: true } },
            seller: {
              select: {
                id: true,
                shopName: true,
                sellerStatus: true,
                sellerId: true,
                createdAt: true,
                seller: { select: PUBLIC_USER_SELECT },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async toggleWishlist(userId: string, productId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });
    if (!product) throw new NotFoundException('Product not found');

    const existing = await this.prisma.wishlist.findUnique({
      where: { userId_productId: { userId, productId } },
    });

    if (existing) {
      await this.prisma.wishlist.delete({ where: { id: existing.id } });
      return { wishlisted: false, productId };
    }

    const item = await this.prisma.wishlist.create({
      data: { userId, productId },
    });
    return { wishlisted: true, productId, id: item.id };
  }

  async removeItem(userId: string, productId: string) {
    await this.prisma.wishlist.deleteMany({
      where: { userId, productId },
    });
    return { removed: true, productId };
  }

  async clearWishlist(userId: string, productIds?: string[]) {
    const where: Record<string, any> = { userId };
    if (productIds && productIds.length > 0) {
      where.productId = { in: productIds };
    }
    const result = await this.prisma.wishlist.deleteMany({ where });
    return { deletedCount: result.count };
  }
}
