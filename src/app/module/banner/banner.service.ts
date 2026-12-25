import { Injectable, NotFoundException } from '@nestjs/common';
import { fileUpload } from 'src/app/helper/fileUploder';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateBannerDto } from './dto/create-banner.dto';
import { UpdateBannerDto } from './dto/update-banner.dto';

@Injectable()
export class BannerService {
  constructor(private readonly prisma: PrismaService) {}

  private async uploadMultipleFiles(
    files?: Express.Multer.File[],
  ): Promise<string[]> {
    if (!files || files.length === 0) return [];
    const validFiles = files.filter((file) => file?.buffer);
    return Promise.all(
      validFiles.map(async (file) => {
        const result = await fileUpload.uploadToCloudinary(file, {
          folder: 'ovanoa/banners',
          maxWidth: 1920,
          maxHeight: 1200,
        });
        return result.url;
      }),
    );
  }

  async getBanners() {
    const banner = await this.prisma.banner.findFirst({
      orderBy: { createdAt: 'desc' },
    });
    if (!banner) {
      return {
        id: null,
        topLeftBanners: [],
        topMiddleUpBanners: [],
        topMiddleDownBanners: [],
        topRightBanners: [],
        middleSectionBanners: [],
        lowerSectionBanners: [],
      };
    }
    return banner;
  }

  async createBanner(
    _dto: CreateBannerDto,
    files: Record<string, Express.Multer.File[]>,
  ) {
    const [
      topLeftBanners,
      topMiddleUpBanners,
      topMiddleDownBanners,
      topRightBanners,
      middleSectionBanners,
      lowerSectionBanners,
    ] = await Promise.all([
      this.uploadMultipleFiles(files?.topLeftBanners),
      this.uploadMultipleFiles(files?.topMiddleUpBanners),
      this.uploadMultipleFiles(files?.topMiddleDownBanners),
      this.uploadMultipleFiles(files?.topRightBanners),
      this.uploadMultipleFiles(files?.middleSectionBanners),
      this.uploadMultipleFiles(files?.lowerSectionBanners),
    ]);

    return this.prisma.banner.create({
      data: {
        topLeftBanners,
        topMiddleUpBanners,
        topMiddleDownBanners,
        topRightBanners,
        middleSectionBanners,
        lowerSectionBanners,
      },
    });
  }

  async updateBanner(
    id: string,
    dto: UpdateBannerDto,
    files: Record<string, Express.Multer.File[]>,
  ) {
    const existing = await this.prisma.banner.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Banner not found');

    const [
      newTopLeft,
      newTopMiddleUp,
      newTopMiddleDown,
      newTopRight,
      newMiddle,
      newLower,
    ] = await Promise.all([
      this.uploadMultipleFiles(files?.topLeftBanners),
      this.uploadMultipleFiles(files?.topMiddleUpBanners),
      this.uploadMultipleFiles(files?.topMiddleDownBanners),
      this.uploadMultipleFiles(files?.topRightBanners),
      this.uploadMultipleFiles(files?.middleSectionBanners),
      this.uploadMultipleFiles(files?.lowerSectionBanners),
    ]);

    const merge = (
      current: string[],
      added: string[],
      removed: string[] = [],
    ) => [...current, ...added].filter((url) => !removed.includes(url));

    return this.prisma.banner.update({
      where: { id },
      data: {
        topLeftBanners: merge(
          existing.topLeftBanners,
          newTopLeft,
          dto.removeTopLeftBanners,
        ),
        topMiddleUpBanners: merge(
          existing.topMiddleUpBanners,
          newTopMiddleUp,
          dto.removeTopMiddleUpBanners,
        ),
        topMiddleDownBanners: merge(
          existing.topMiddleDownBanners,
          newTopMiddleDown,
          dto.removeTopMiddleDownBanners,
        ),
        topRightBanners: merge(
          existing.topRightBanners,
          newTopRight,
          dto.removeTopRightBanners,
        ),
        middleSectionBanners: merge(
          existing.middleSectionBanners,
          newMiddle,
          dto.removeMiddleSectionBanners,
        ),
        lowerSectionBanners: merge(
          existing.lowerSectionBanners,
          newLower,
          dto.removeLowerSectionBanners,
        ),
      },
    });
  }

  async deleteBanner(id: string) {
    const existing = await this.prisma.banner.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Banner not found');
    return this.prisma.banner.delete({ where: { id } });
  }
}
