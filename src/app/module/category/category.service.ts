import {
  BadRequestException,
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
    const title = data.title.trim();
    const existing = await this.prisma.category.findUnique({
      where: { title },
    });
    if (existing) throw new HttpException('Category already exists', 400);

    if (data.parentId) {
      const parent = await this.prisma.category.findUnique({
        where: { id: data.parentId },
      });
      if (!parent) throw new BadRequestException('Parent category not found');
    }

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
        title,
        image: imageUrl,
        parentId: data.parentId || null,
      },
      include: {
        parent: { select: { id: true, title: true } },
        subcategories: true,
      },
    });
  }

  async getAllCategory(params: IFilterParams, options: IOptions) {
    const { limit, page, skip, sortBy, sortOrder } = paginationHelper(options, [
      'createdAt',
      'updatedAt',
      'title',
    ]);

    const extra: Record<string, any> = {};
    if (params.flat === 'true' || params.flat === true) {
      // Return all categories & subcategories flat
    } else if (params.parentId) {
      extra.parentId = String(params.parentId);
    } else if (!params.searchTerm) {
      extra.parentId = null;
    }

    const cleanParams: IFilterParams = { ...params };
    delete cleanParams.flat;
    delete cleanParams.parentId;

    const whereCondition = buildWhereConditions(cleanParams, ['title'], extra);

    const [result, total] = await Promise.all([
      this.prisma.category.findMany({
        where: whereCondition,
        include: {
          parent: { select: { id: true, title: true } },
          subcategories: {
            include: {
              _count: { select: { products: true } },
            },
            orderBy: { title: 'asc' },
          },
          _count: { select: { products: true, subcategories: true } },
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
    const result = await this.prisma.category.findUnique({
      where: { id },
      include: {
        parent: { select: { id: true, title: true } },
        subcategories: {
          include: { _count: { select: { products: true } } },
        },
      },
    });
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

    const updateData: {
      title?: string;
      image?: string;
      parentId?: string | null;
    } = {};

    if (data.title) updateData.title = data.title.trim();

    if (data.parentId !== undefined) {
      if (data.parentId === id) {
        throw new BadRequestException('Category cannot be its own parent');
      }
      if (data.parentId) {
        const parent = await this.prisma.category.findUnique({
          where: { id: data.parentId },
        });
        if (!parent) throw new BadRequestException('Parent category not found');
        updateData.parentId = data.parentId;
      } else {
        updateData.parentId = null;
      }
    }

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
      include: {
        parent: { select: { id: true, title: true } },
        subcategories: true,
      },
    });
  }

  async deleteCategory(id: string) {
    const existing = await this.prisma.category.findUnique({
      where: { id },
      include: { _count: { select: { products: true, subcategories: true } } },
    });
    if (!existing) throw new NotFoundException('Category not found');
    if (existing._count.subcategories > 0) {
      throw new ConflictException(
        'Cannot delete category that still has subcategories',
      );
    }
    if (existing._count.products > 0) {
      throw new ConflictException(
        'Cannot delete category that still contains products',
      );
    }

    return this.prisma.category.delete({ where: { id } });
  }
}
