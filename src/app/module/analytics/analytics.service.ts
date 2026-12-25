import { Injectable } from '@nestjs/common';
import {
  ProductStatus,
  SellerStatus,
  UserRole,
} from 'prisma/generated/prisma/enums';
import { PrismaService } from 'src/prisma/prisma.service';

type Period = 'day' | 'week' | 'month' | 'year';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  private buildBuckets(period: Period) {
    const now = new Date();
    const buckets: { label: string; start: Date; end: Date }[] = [];

    if (period === 'day') {
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setHours(now.getHours() - i * 4, 0, 0, 0);
        const end = new Date(d);
        end.setHours(d.getHours() + 4);
        buckets.push({
          label: `${String(d.getHours()).padStart(2, '0')}:00`,
          start: d,
          end,
        });
      }
    } else if (period === 'week') {
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(now.getDate() - i);
        d.setHours(0, 0, 0, 0);
        const end = new Date(d);
        end.setDate(d.getDate() + 1);
        buckets.push({ label: days[d.getDay()], start: d, end });
      }
    } else if (period === 'year') {
      const months = [
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'May',
        'Jun',
        'Jul',
        'Aug',
        'Sep',
        'Oct',
        'Nov',
        'Dec',
      ];
      for (let i = 11; i >= 0; i--) {
        const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
        buckets.push({ label: months[start.getMonth()], start, end });
      }
    } else {
      // month -> 4 weeks
      for (let i = 3; i >= 0; i--) {
        const end = new Date(now);
        end.setDate(now.getDate() - i * 7);
        const start = new Date(end);
        start.setDate(end.getDate() - 7);
        buckets.push({ label: `Wk ${4 - i}`, start, end });
      }
    }

    return buckets;
  }

  async getSellerDashboard(userId: string, period: Period = 'month') {
    const seller = await this.prisma.seller.findUnique({
      where: { sellerId: userId },
    });
    if (!seller) {
      return {
        seller: null,
        kpis: {
          liveProducts: 0,
          pendingProducts: 0,
          rejectedProducts: 0,
          totalViews: 0,
        },
        viewingReport: [],
        recentViewingUsers: [],
      };
    }

    const [liveProducts, pendingProducts, rejectedProducts, products] =
      await Promise.all([
        this.prisma.product.count({
          where: { sellerId: seller.id, status: ProductStatus.approved },
        }),
        this.prisma.product.count({
          where: { sellerId: seller.id, status: ProductStatus.pending },
        }),
        this.prisma.product.count({
          where: { sellerId: seller.id, status: ProductStatus.rejected },
        }),
        this.prisma.product.findMany({
          where: { sellerId: seller.id },
          select: { id: true, viewsCount: true },
        }),
      ]);

    const productIds = products.map((p) => p.id);
    const totalViews = products.reduce((acc, p) => acc + p.viewsCount, 0);

    const buckets = this.buildBuckets(period);
    const viewingReport = await Promise.all(
      buckets.map(async (b) => {
        const prevStart = new Date(
          b.start.getTime() - (b.end.getTime() - b.start.getTime()) * buckets.length,
        );
        const prevEnd = new Date(
          b.end.getTime() - (b.end.getTime() - b.start.getTime()) * buckets.length,
        );

        const [current, previous] =
          productIds.length > 0
            ? await Promise.all([
                this.prisma.productView.count({
                  where: {
                    productId: { in: productIds },
                    createdAt: { gte: b.start, lt: b.end },
                  },
                }),
                this.prisma.productView.count({
                  where: {
                    productId: { in: productIds },
                    createdAt: { gte: prevStart, lt: prevEnd },
                  },
                }),
              ])
            : [0, 0];

        return { label: b.label, thisPeriod: current, lastPeriod: previous };
      }),
    );

    const recentViewingUsers =
      productIds.length > 0
        ? await this.prisma.productView.findMany({
            where: {
              productId: { in: productIds },
              viewerId: { not: null },
            },
            include: {
              product: { select: { id: true, title: true } },
              viewer: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  email: true,
                  country: true,
                  image: true,
                },
              },
            },
            orderBy: { createdAt: 'desc' },
            take: 20,
          })
        : [];

    return {
      seller: {
        id: seller.id,
        shopName: seller.shopName,
        sellerStatus: seller.sellerStatus,
      },
      kpis: {
        liveProducts,
        pendingProducts,
        rejectedProducts,
        totalViews,
      },
      viewingReport,
      recentViewingUsers,
    };
  }

  async getAdminDashboard(period: Period = 'year') {
    const [
      totalUsers,
      totalSellers,
      verifiedSellers,
      totalProducts,
      pendingProducts,
      pendingVerifications,
      totalContacts,
    ] = await Promise.all([
      this.prisma.user.count({ where: { role: { not: UserRole.admin } } }),
      this.prisma.seller.count(),
      this.prisma.seller.count({
        where: { sellerStatus: SellerStatus.approved },
      }),
      this.prisma.product.count(),
      this.prisma.product.count({ where: { status: ProductStatus.pending } }),
      this.prisma.seller.count({
        where: { sellerStatus: SellerStatus.pending },
      }),
      this.prisma.contactSupport.count(),
    ]);

    const buckets = this.buildBuckets(period);
    const joiningReport = await Promise.all(
      buckets.map(async (b) => {
        const [users, sellers] = await Promise.all([
          this.prisma.user.count({
            where: {
              role: { not: UserRole.admin },
              createdAt: { gte: b.start, lt: b.end },
            },
          }),
          this.prisma.seller.count({
            where: { createdAt: { gte: b.start, lt: b.end } },
          }),
        ]);
        return { label: b.label, users, sellers };
      }),
    );

    return {
      kpis: {
        totalUsers,
        totalSellers,
        verifiedSellers,
        totalProducts,
        pendingProducts,
        pendingVerifications,
        totalContacts,
      },
      joiningReport,
    };
  }
}
