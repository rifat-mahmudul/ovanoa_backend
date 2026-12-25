import {
  ConflictException,
  HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import buildWhereConditions from 'src/app/helper/buildWhereConditions';
import { fileUpload } from 'src/app/helper/fileUploder';
import paginationHelper, { IOptions } from 'src/app/helper/pagenation';
import { IFilterParams } from 'src/app/helper/pick';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoryService {
  constructor(private readonly prisma: PrismaService) {}

  async createCategory(data: CreateCategoryDto, file?: Express.Multer.File) {
    const existing = await this.prisma.category.findUnique({
      where: { title: data.title.trim() },
    });
    if (existing) throw new HttpException('Category already exists', 400);

    let imageUrl: string | undefined;
    if (file?.buffer) {
      const { url } = await fileUpload.uploadToCloudinary(file, {
        folder: 'ovanoa/categories',
        maxWidth: 600,
        maxHeight: 600,
      });
      imageUrl = url;
    }

    return this.prisma.category.create({
      data: {
        title: data.title.trim(),
        image: imageUrl,
      },
    });
  }

  async getAllCategory(params: IFilterParams, options: IOptions) {
    const { limit, page, skip, sortBy, sortOrder } = paginationHelper(options, [
      'createdAt',
      'updatedAt',
      'title',
    ]);
    const whereCondition = buildWhereConditions(params, ['title']);

    const [result, total] = await Promise.all([
      this.prisma.category.findMany({
        where: whereCondition,
        include: {
          _count: { select: { products: true } },
        },
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.category.count({ where: whereCondition }),
    ]);

    return {
      data: result,
      meta: { total, page, limit },
    };
  }

  async getSingleCategory(id: string) {
    const result = await this.prisma.category.findUnique({ where: { id } });
    if (!result) throw new NotFoundException('Category not found');
    return result;
  }

  async updateCategory(
    id: string,
    data: UpdateCategoryDto,
    file?: Express.Multer.File,
  ) {
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Category not found');

    const updateData: { title?: string; image?: string } = {};
    if (data.title) updateData.title = data.title.trim();

    if (file?.buffer) {
      const { url } = await fileUpload.uploadToCloudinary(file, {
        folder: 'ovanoa/categories',
        maxWidth: 600,
        maxHeight: 600,
      });
      updateData.image = url;
    }

    return this.prisma.category.update({
      where: { id },
      data: updateData,
    });
  }

  async deleteCategory(id: string) {
    const existing = await this.prisma.category.findUnique({
      where: { id },
      include: { _count: { select: { products: true } } },
    });
    if (!existing) throw new NotFoundException('Category not found');
    if (existing._count.products > 0) {
      throw new ConflictException(
        'Cannot delete category that still contains products',
      );
    }

    return this.prisma.category.delete({ where: { id } });
  }
}
