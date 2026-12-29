import { NotificationType, UserRole } from 'prisma/generated/prisma/enums';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateRatingDto } from './dto/create-rating.dto';

@Injectable()
export class RatingService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateRatingDto) {
    const rating = await this.prisma.websiteRating.create({
      data: {
        userId,
        rating: dto.rating,
        comment: dto.comment?.trim(),
      },
    });

    const admins = await this.prisma.user.findMany({
      where: { role: UserRole.admin },
      select: { id: true },
    });
    if (admins.length > 0) {
      await this.prisma.notification.createMany({
        data: admins.map((admin) => ({
          userId: admin.id,
          type: NotificationType.system,
          title: `New ${dto.rating}-Star Website Review`,
          message: dto.comment?.trim()
            ? dto.comment.trim().slice(0, 100)
            : 'A user submitted a new rating.',
          link: '/admin/reviews',
        })),
      });
    }

    return rating;
  }

  async snooze(userId: string) {
    const sentCount = await this.prisma.message.count({
      where: { senderId: userId },
    });
    const nextPromptAt = Math.max(sentCount, 5) + 20;

    await this.prisma.user.update({
      where: { id: userId },
      data: { nextRatingPromptAt: nextPromptAt },
    });

    return { nextRatingPromptAt: nextPromptAt };
  }

  async findAll() {
    const [items, aggregate] = await Promise.all([
      this.prisma.websiteRating.findMany({
        include: {
          user: {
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
        take: 200,
      }),
      this.prisma.websiteRating.aggregate({
        _avg: { rating: true },
        _count: { rating: true },
      }),
    ]);

    const distribution = [5, 4, 3, 2, 1].map((star) => ({
      star,
      count: items.filter((item) => item.rating === star).length,
    }));

    return {
      average: Number((aggregate._avg.rating || 0).toFixed(2)),
      total: aggregate._count.rating,
      distribution,
      items,
    };
  }

  async remove(id: string) {
    const existing = await this.prisma.websiteRating.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Review not found');
    return this.prisma.websiteRating.delete({ where: { id } });
  }
}
