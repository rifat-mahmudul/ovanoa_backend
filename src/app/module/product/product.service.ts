import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  NotificationType,
  ProductStatus,
  UserRole,
} from 'prisma/generated/prisma/enums';
import buildWhereConditions from 'src/app/helper/buildWhereConditions';
import { fileUpload } from 'src/app/helper/fileUploder';
import paginationHelper, { IOptions } from 'src/app/helper/pagenation';
import { IFilterParams } from 'src/app/helper/pick';
import { PUBLIC_USER_SELECT } from 'src/app/helper/safeUser';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';

type ProductFiles = {
  thumbnail?: Express.Multer.File;
  pictures?: Express.Multer.File[];
  videos?: Express.Multer.File[];
};

const PRODUCT_INCLUDE = {
  category: { select: { id: true, title: true, image: true } },
  seller: {
    select: {
      id: true,
      shopName: true,
      shopPhoto: true,
      sellerStatus: true,
      createdAt: true,
      sellerId: true,
      seller: { select: PUBLIC_USER_SELECT },
    },
  },
} as const;

@Injectable()
export class ProductService {
  constructor(private readonly prisma: PrismaService) {}

  async createProduct(
    userId: string,
    dto: CreateProductDto,
    files?: ProductFiles,
  ) {
    const seller = await this.prisma.seller.findUnique({
      where: { sellerId: userId },
    });
    if (!seller) {
      throw new BadRequestException('Please create your shop first');
    }

    const category = await this.prisma.category.findUnique({
      where: { id: dto.categoryId },
    });
    if (!category) {
      throw new BadRequestException('Category not found');
    }

    let thumbnailUrl: string | undefined;
    if (files?.thumbnail?.buffer) {
      const result = await fileUpload.uploadToCloudinary(files.thumbnail, {
        folder: 'ovanoa/products',
        maxWidth: 1200,
        maxHeight: 1200,
      });
      thumbnailUrl = result.url;
    }

    let pictureUrls: string[] = [];
    if (files?.pictures && files.pictures.length > 0) {
      const results = await Promise.all(
        files.pictures
          .filter((f) => f?.buffer)
          .map((f) =>
            fileUpload.uploadToCloudinary(f, {
              folder: 'ovanoa/products',
              maxWidth: 1200,
              maxHeight: 1200,
            }),
          ),
      );
      pictureUrls = results.map((r) => r.url);
    }

    let videoUrls: string[] = [];
    if (files?.videos && files.videos.length > 0) {
      const results = await Promise.all(
        files.videos
          .filter((f) => f?.buffer)
          .map((f) =>
            fileUpload.uploadToCloudinary(f, {
              folder: 'ovanoa/products/videos',
              resourceType: 'video',
            }),
          ),
      );
      videoUrls = results.map((r) => r.url);
    }

    const created = await this.prisma.product.create({
      data: {
        title: dto.title.trim(),
        price: dto.price,
        originalPrice: dto.originalPrice,
        unit: dto.unit || 'Per Box',
        brand: dto.brand?.trim(),
        colors: dto.colors || [],
        quantityKg: dto.quantityKg,
        minimalQuantity: dto.minimalQuantity ?? 1,
        shortDescription: dto.shortDescription?.trim(),
        description: dto.description?.trim(),
        categoryId: dto.categoryId,
        sellerId: seller.id, // FK references Seller.id
        thumbnail: thumbnailUrl || pictureUrls[0],
        pictures: pictureUrls,
        videos: videoUrls,
        status: ProductStatus.pending,
      },
      include: PRODUCT_INCLUDE,
    });

    const admins = await this.prisma.user.findMany({
      where: { role: UserRole.admin },
      select: { id: true },
    });
    if (admins.length > 0) {
      await this.prisma.notification.createMany({
        data: admins.map((admin) => ({
          userId: admin.id,
          type: NotificationType.new_product_request,
          title: 'New Product Request',
          message: `"${created.title}" was submitted by ${seller.shopName} for approval.`,
          link: '/admin/products',
        })),
      });
    }

    return created;
  }

  async getAllProducts(
    params: IFilterParams,
    options: IOptions,
    isAdmin = false,
  ) {
    const { limit, page, skip, sortBy, sortOrder } = paginationHelper(options, [
      'createdAt',
      'updatedAt',
      'price',
      'viewsCount',
      'title',
    ]);

    const extra: Record<string, any> = {};
    if (!isAdmin) {
      extra.status = ProductStatus.approved;
    } else if (params.status) {
      extra.status = params.status;
    }

    if (params.minPrice !== undefined || params.maxPrice !== undefined) {
      const minP = Number(params.minPrice);
      const maxP = Number(params.maxPrice);
      const priceFilter: Record<string, number> = {};
      if (params.minPrice !== undefined && Number.isFinite(minP) && minP >= 0) {
        priceFilter.gte = minP;
      }
      if (params.maxPrice !== undefined && Number.isFinite(maxP) && maxP >= 0) {
        priceFilter.lte = maxP;
      }
      if (Object.keys(priceFilter).length > 0) {
        extra.price = priceFilter;
      }
    }

    if (params.bestDeals === 'true' || params.bestDeals === true) {
      extra.originalPrice = { not: null };
    }

    const cleanParams: IFilterParams = { ...params };
    delete cleanParams.status;
    delete cleanParams.minPrice;
    delete cleanParams.maxPrice;
    delete cleanParams.bestDeals;

    const whereCondition = buildWhereConditions(
      cleanParams,
      ['title', 'description', 'brand'],
      extra,
    );

    const [result, total] = await Promise.all([
      this.prisma.product.findMany({
        where: whereCondition,
        include: PRODUCT_INCLUDE,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.product.count({ where: whereCondition }),
    ]);

    return {
      meta: { page, limit, total },
      data: result,
    };
  }

  async getMyProducts(
    userId: string,
    params: IFilterParams,
    options: IOptions,
  ) {
    const seller = await this.prisma.seller.findUnique({
      where: { sellerId: userId },
    });
    if (!seller) {
      return { meta: { page: 1, limit: 10, total: 0 }, data: [] };
    }

    const { limit, page, skip, sortBy, sortOrder } = paginationHelper(options, [
      'createdAt',
      'updatedAt',
      'price',
      'viewsCount',
      'title',
    ]);

    const whereCondition = buildWhereConditions(
      params,
      ['title', 'description'],
      { sellerId: seller.id },
    );

    const [result, total] = await Promise.all([
      this.prisma.product.findMany({
        where: whereCondition,
        include: PRODUCT_INCLUDE,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.product.count({ where: whereCondition }),
    ]);

    return {
      meta: { page, limit, total },
      data: result,
    };
  }

  async getProductById(id: string, viewerId?: string, viewerRole?: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: PRODUCT_INCLUDE,
    });
    if (!product) throw new NotFoundException('Product not found');

    if (
      product.status !== ProductStatus.approved &&
      viewerRole !== UserRole.admin &&
      viewerId !== product.seller.sellerId
    ) {
      throw new NotFoundException('Product not found');
    }

    // Track product view asynchronously without blocking response
    Promise.all([
      this.prisma.product.update({
        where: { id },
        data: { viewsCount: { increment: 1 } },
      }),
      this.prisma.productView.create({
        data: {
          productId: id,
          viewerId: viewerId && viewerId !== product.seller.sellerId ? viewerId : null,
        },
      }),
    ]).catch(() => undefined);

    return product;
  }

  async updateProduct(
    userId: string,
    userRole: string,
    id: string,
    dto: UpdateProductDto,
    files?: ProductFiles,
  ) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: { seller: true },
    });
    if (!product) throw new NotFoundException('Product not found');

    if (product.seller.sellerId !== userId && userRole !== UserRole.admin) {
      throw new ForbiddenException('You can only update your own products');
    }

    const data: Record<string, any> = {};
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.price !== undefined) data.price = dto.price;
    if (dto.originalPrice !== undefined) data.originalPrice = dto.originalPrice;
    if (dto.unit !== undefined) data.unit = dto.unit;
    if (dto.brand !== undefined) data.brand = dto.brand.trim();
    if (dto.colors !== undefined) data.colors = dto.colors;
    if (dto.quantityKg !== undefined) data.quantityKg = dto.quantityKg;
    if (dto.minimalQuantity !== undefined) {
      data.minimalQuantity = dto.minimalQuantity;
    }
    if (dto.shortDescription !== undefined) {
      data.shortDescription = dto.shortDescription.trim();
    }
    if (dto.description !== undefined) {
      data.description = dto.description.trim();
    }
    if (dto.categoryId !== undefined) {
      const category = await this.prisma.category.findUnique({
        where: { id: dto.categoryId },
      });
      if (!category) throw new BadRequestException('Category not found');
      data.categoryId = dto.categoryId;
    }

    if (files?.thumbnail?.buffer) {
      const result = await fileUpload.uploadToCloudinary(files.thumbnail, {
        folder: 'ovanoa/products',
        maxWidth: 1200,
        maxHeight: 1200,
      });
      data.thumbnail = result.url;
    }
    if (files?.pictures && files.pictures.length > 0) {
      const results = await Promise.all(
        files.pictures
          .filter((f) => f?.buffer)
          .map((f) =>
            fileUpload.uploadToCloudinary(f, {
              folder: 'ovanoa/products',
              maxWidth: 1200,
              maxHeight: 1200,
            }),
          ),
      );
      data.pictures = [...product.pictures, ...results.map((r) => r.url)];
    }
    if (files?.videos && files.videos.length > 0) {
      const results = await Promise.all(
        files.videos
          .filter((f) => f?.buffer)
          .map((f) =>
            fileUpload.uploadToCloudinary(f, {
              folder: 'ovanoa/products/videos',
              resourceType: 'video',
            }),
          ),
      );
      data.videos = [...product.videos, ...results.map((r) => r.url)];
    }

    const updatedProduct = await this.prisma.product.update({
      where: { id },
      data,
      include: PRODUCT_INCLUDE,
    });

    if (userRole !== UserRole.admin) {
      const admins = await this.prisma.user.findMany({
        where: { role: UserRole.admin },
        select: { id: true },
      });
      if (admins.length > 0) {
        await this.prisma.notification.createMany({
          data: admins.map((admin) => ({
            userId: admin.id,
            type: NotificationType.new_product_request,
            title: 'Product Updated',
            message: `"${updatedProduct.title}" was updated by ${product.seller.shopName}.`,
            link: '/admin/products',
          })),
        });
      }
    }

    return updatedProduct;
  }

  async adminUpdateStatus(id: string, status: ProductStatus) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: { seller: true },
    });
    if (!product) throw new NotFoundException('Product not found');

    const updated = await this.prisma.product.update({
      where: { id },
      data: { status },
      include: PRODUCT_INCLUDE,
    });

    await this.prisma.notification.create({
      data: {
        userId: product.seller.sellerId,
        type:
          status === ProductStatus.approved
            ? NotificationType.product_approved
            : NotificationType.product_rejected,
        title:
          status === ProductStatus.approved
            ? 'Product Approved!'
            : 'Product Rejected',
        message: `Your product "${product.title}" has been ${status}.`,
        link:
          status === ProductStatus.approved
            ? '/seller/active-products'
            : '/seller/pending-products',
      },
    });

    return updated;
  }

  async deleteProduct(userId: string, userRole: string, id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: { seller: true },
    });
    if (!product) throw new NotFoundException('Product not found');

    if (product.seller.sellerId !== userId && userRole !== UserRole.admin) {
      throw new ForbiddenException('You can only delete your own products');
    }

    return this.prisma.product.delete({ where: { id } });
  }
}
