import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateRatingDto } from './dto/create-rating.dto';

@Injectable()
export class RatingService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateRatingDto) {
    return this.prisma.websiteRating.create({
      data: {
        userId,
        rating: dto.rating,
        comment: dto.comment?.trim(),
      },
    });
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
              image: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      this.prisma.websiteRating.aggregate({
        _avg: { rating: true },
        _count: { rating: true },
      }),
    ]);

    return {
      average: Number((aggregate._avg.rating || 0).toFixed(2)),
      total: aggregate._count.rating,
      items,
    };
  }
}
