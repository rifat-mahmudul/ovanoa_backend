import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ActiveMode,
  NotificationType,
  ProductStatus,
  SellerStatus,
  UserRole,
} from 'prisma/generated/prisma/enums';
import buildWhereConditions from 'src/app/helper/buildWhereConditions';
import { fileUpload } from 'src/app/helper/fileUploder';
import paginationHelper, { IOptions } from 'src/app/helper/pagenation';
import { IFilterParams } from 'src/app/helper/pick';
import { PUBLIC_USER_SELECT, SAFE_USER_SELECT } from 'src/app/helper/safeUser';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateFirstSellerDto } from './dto/create-seller.dto';
import { UpdateSellerDto } from './dto/update-seller.dto';

@Injectable()
export class SellerService {
  constructor(private readonly prisma: PrismaService) {}

  async createSeller(
    userId: string,
    createSellerDto: CreateFirstSellerDto,
    file?: {
      shopPhoto?: Express.Multer.File | Express.Multer.File[];
      shopCoverPhoto?: Express.Multer.File | Express.Multer.File[];
    },
  ) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    if (!user.isVerified) {
      throw new BadRequestException('Please verify your email first');
    }

    const existingSeller = await this.prisma.seller.findUnique({
      where: { sellerId: userId },
    });
    if (existingSeller) {
      throw new BadRequestException('You already have a seller shop');
    }

    const data: {
      shopName: string;
      discription?: string;
      shopPhoto?: string;
      shopCoverPhoto?: string;
    } = {
      shopName: createSellerDto.shopName.trim(),
      discription: createSellerDto.discription?.trim(),
    };

    const shopPhoto = Array.isArray(file?.shopPhoto)
      ? file.shopPhoto[0]
      : file?.shopPhoto;
    if (shopPhoto?.buffer) {
      const { url } = await fileUpload.uploadToCloudinary(shopPhoto, {
        folder: 'ovanoa/shops',
        maxWidth: 800,
        maxHeight: 800,
      });
      data.shopPhoto = url;
    }

    const shopCoverPhoto = Array.isArray(file?.shopCoverPhoto)
      ? file.shopCoverPhoto[0]
      : file?.shopCoverPhoto;
    if (shopCoverPhoto?.buffer) {
      const { url } = await fileUpload.uploadToCloudinary(shopCoverPhoto, {
        folder: 'ovanoa/shops',
        maxWidth: 1600,
        maxHeight: 800,
      });
      data.shopCoverPhoto = url;
    }

    const createdSeller = await this.prisma.$transaction(async (tx) => {
      const seller = await tx.seller.create({
        data: {
          sellerId: userId,
          ...data,
        },
      });
      await tx.user.update({
        where: { id: userId },
        data: {
          role: user.role === UserRole.admin ? UserRole.admin : UserRole.seller,
          activeMode: ActiveMode.seller,
        },
      });
      return seller;
    });

    const admins = await this.prisma.user.findMany({
      where: { role: UserRole.admin },
      select: { id: true },
    });
    if (admins.length > 0) {
      await this.prisma.notification.createMany({
        data: admins.map((admin) => ({
          userId: admin.id,
          type: NotificationType.new_seller_request,
          title: 'New Seller Shop Created',
          message: `"${createdSeller.shopName}" joined as a new seller shop.`,
          link: '/admin/verifications',
        })),
      });
    }

    await this.prisma.notification.create({
      data: {
        userId,
        type: NotificationType.system,
        title: 'Shop Created Successfully',
        message: `Your shop "${createdSeller.shopName}" is ready. Submit KYC documents to get verified.`,
        link: '/seller/my-shop',
      },
    });

    return createdSeller;
  }

  async getMyShop(userId: string) {
    const seller = await this.prisma.seller.findUnique({
      where: { sellerId: userId },
      include: {
        seller: { select: SAFE_USER_SELECT },
        product: {
          orderBy: { createdAt: 'desc' },
          include: { category: { select: { id: true, title: true } } },
        },
      },
    });
    if (!seller) throw new NotFoundException('Shop not found');
    return seller;
  }

  async getPublicShop(id: string) {
    const seller = await this.prisma.seller.findUnique({
      where: { id },
      select: {
        id: true,
        shopName: true,
        shopPhoto: true,
        shopCoverPhoto: true,
        discription: true,
        sellerStatus: true,
        createdAt: true,
        seller: { select: PUBLIC_USER_SELECT },
        product: {
          where: { status: ProductStatus.approved },
          orderBy: { createdAt: 'desc' },
          include: { category: { select: { id: true, title: true } } },
        },
      },
    });
    if (!seller) throw new NotFoundException('Shop not found');
    return seller;
  }

  async getAllSeller(params: IFilterParams, options: IOptions) {
    const { limit, page, skip, sortBy, sortOrder } = paginationHelper(options, [
      'createdAt',
      'updatedAt',
      'shopName',
      'sellerStatus',
    ]);

    const extra: Record<string, any> = {};
    if (params.country) {
      extra.seller = {
        country: { contains: String(params.country), mode: 'insensitive' },
      };
    }

    const cleanParams: IFilterParams = { ...params };
    delete cleanParams.country;

    const whereCondition = buildWhereConditions(
      cleanParams,
      ['shopName', 'discription'],
      extra,
    );

    const [result, total] = await Promise.all([
      this.prisma.seller.findMany({
        where: whereCondition,
        include: {
          seller: {
            select: {
              ...SAFE_USER_SELECT,
              _count: {
                select: {
                  sellerConversations: true,
                },
              },
            },
          },
          _count: { select: { product: true } },
        },
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.seller.count({ where: whereCondition }),
    ]);

    return {
      meta: { page, limit, total },
      data: result,
    };
  }

  async getSingleSeller(id: string) {
    const seller = await this.prisma.seller.findUnique({
      where: { id },
      include: {
        seller: { select: SAFE_USER_SELECT },
        product: {
          orderBy: { createdAt: 'desc' },
          include: { category: { select: { id: true, title: true } } },
        },
      },
    });
    if (!seller) throw new NotFoundException('Seller not found');
    return seller;
  }

  async updateSeller(
    userId: string,
    userRole: string,
    id: string,
    updateSellerDto: UpdateSellerDto,
    file?: {
      shopPhoto?: Express.Multer.File | Express.Multer.File[];
      shopCoverPhoto?: Express.Multer.File | Express.Multer.File[];
      nationalId?: Express.Multer.File[];
      tradeLicense?: Express.Multer.File | Express.Multer.File[];
      shopInfo?: Express.Multer.File | Express.Multer.File[];
    },
  ) {
    const seller = await this.prisma.seller.findUnique({ where: { id } });
    if (!seller) throw new NotFoundException('Seller not found');

    if (seller.sellerId !== userId && userRole !== UserRole.admin) {
      throw new ForbiddenException('You can only update your own shop');
    }

    const data: Record<string, any> = {};
    if (updateSellerDto.shopName !== undefined) {
      data.shopName = updateSellerDto.shopName.trim();
    }
    if (updateSellerDto.discription !== undefined) {
      data.discription = updateSellerDto.discription.trim();
    }
    if (updateSellerDto.shopInfo !== undefined) {
      data.shopInfo = updateSellerDto.shopInfo;
    }

    const shopPhoto = Array.isArray(file?.shopPhoto)
      ? file.shopPhoto[0]
      : file?.shopPhoto;
    if (shopPhoto?.buffer) {
      const { url } = await fileUpload.uploadToCloudinary(shopPhoto, {
        folder: 'ovanoa/shops',
        maxWidth: 800,
        maxHeight: 800,
      });
      data.shopPhoto = url;
    }

    const shopCoverPhoto = Array.isArray(file?.shopCoverPhoto)
      ? file.shopCoverPhoto[0]
      : file?.shopCoverPhoto;
    if (shopCoverPhoto?.buffer) {
      const { url } = await fileUpload.uploadToCloudinary(shopCoverPhoto, {
        folder: 'ovanoa/shops',
        maxWidth: 1600,
        maxHeight: 800,
      });
      data.shopCoverPhoto = url;
    }

    let kycSubmitted = false;

    if (file?.nationalId && Array.isArray(file.nationalId)) {
      const validFiles = file.nationalId.filter((item) => item?.buffer);
      if (validFiles.length > 0) {
        const results = await Promise.all(
          validFiles.map((item) =>
            fileUpload.uploadToCloudinary(item, {
              folder: 'ovanoa/kyc',
              maxWidth: 1600,
              maxHeight: 1600,
            }),
          ),
        );
        data.nationalId = results.map((item) => item.url);
        kycSubmitted = true;
      }
    }

    const tradeLicense = Array.isArray(file?.tradeLicense)
      ? file.tradeLicense[0]
      : file?.tradeLicense;
    if (tradeLicense?.buffer) {
      const { url } = await fileUpload.uploadToCloudinary(tradeLicense, {
        folder: 'ovanoa/kyc',
        maxWidth: 1600,
        maxHeight: 1600,
      });
      data.tradeLicense = url;
      kycSubmitted = true;
    }

    const shopInfoFile = Array.isArray(file?.shopInfo)
      ? file.shopInfo[0]
      : file?.shopInfo;
    if (shopInfoFile?.buffer) {
      const { url } = await fileUpload.uploadToCloudinary(shopInfoFile, {
        folder: 'ovanoa/kyc',
        maxWidth: 1600,
        maxHeight: 1600,
      });
      data.shopInfo = url;
      kycSubmitted = true;
    }

    if (kycSubmitted) {
      data.sellerStatus = SellerStatus.pending;
    }

    const updated = await this.prisma.seller.update({
      where: { id },
      data,
    });

    if (kycSubmitted) {
      const admins = await this.prisma.user.findMany({
        where: { role: UserRole.admin },
        select: { id: true },
      });
      if (admins.length > 0) {
        await this.prisma.notification.createMany({
          data: admins.map((admin) => ({
            userId: admin.id,
            type: NotificationType.new_seller_request,
            title: 'New Shop Verification Request',
            message: `${updated.shopName} submitted verification documents for review.`,
            link: `/admin/verifications`,
          })),
        });
      }

      await this.prisma.notification.create({
        data: {
          userId: updated.sellerId,
          type: NotificationType.system,
          title: 'KYC Documents Submitted',
          message: `Your verification request for "${updated.shopName}" is under admin review.`,
          link: '/seller/my-shop',
        },
      });
    }

    return updated;
  }

  async deleteSeller(id: string) {
    const seller = await this.prisma.seller.findUnique({ where: { id } });
    if (!seller) throw new NotFoundException('Seller not found');
    return this.prisma.seller.delete({ where: { id } });
  }

  async adminApproveSeller(id: string) {
    const seller = await this.prisma.seller.findUnique({ where: { id } });
    if (!seller) throw new NotFoundException('Seller not found');
    if (seller.sellerStatus === SellerStatus.approved) {
      throw new BadRequestException('Seller already approved');
    }

    const updated = await this.prisma.seller.update({
      where: { id },
      data: { sellerStatus: SellerStatus.approved },
    });

    await this.prisma.notification.create({
      data: {
        userId: seller.sellerId,
        type: NotificationType.seller_approved,
        title: 'Shop Verified!',
        message: `Congratulations! Your shop "${seller.shopName}" has been verified.`,
        link: '/seller/my-shop',
      },
    });

    return updated;
  }

  async adminRejectSeller(id: string) {
    const seller = await this.prisma.seller.findUnique({ where: { id } });
    if (!seller) throw new NotFoundException('Seller not found');
    if (seller.sellerStatus === SellerStatus.rejected) {
      throw new BadRequestException('Seller already rejected');
    }

    const updated = await this.prisma.seller.update({
      where: { id },
      data: { sellerStatus: SellerStatus.rejected },
    });

    await this.prisma.notification.create({
      data: {
        userId: seller.sellerId,
        type: NotificationType.seller_rejected,
        title: 'Verification Rejected',
        message: `Your shop "${seller.shopName}" verification was rejected. Please re-submit valid documents.`,
        link: '/seller/my-shop',
      },
    });

    return updated;
  }
}
