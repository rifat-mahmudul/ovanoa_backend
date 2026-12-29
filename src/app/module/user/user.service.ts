import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import bcrypt from 'bcrypt';
import { ActiveMode, NotificationType, UserRole } from 'prisma/generated/prisma/enums';
import config from 'src/app/config';
import buildWhereConditions from 'src/app/helper/buildWhereConditions';
import { fileUpload } from 'src/app/helper/fileUploder';
import paginationHelper, { IOptions } from 'src/app/helper/pagenation';
import { IFilterParams } from 'src/app/helper/pick';
import { SAFE_USER_SELECT } from 'src/app/helper/safeUser';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateUserDto, UpdateProfileDto } from './dto/create-user.dto';

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  async createUser(createUserDto: CreateUserDto) {
    const email = createUserDto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (user) {
      throw new HttpException('User already exists', HttpStatus.BAD_REQUEST);
    }

    const hashPassword = await bcrypt.hash(
      createUserDto.password,
      Number(config.bcryptSaltRounds) || 10,
    );

    return this.prisma.user.create({
      data: {
        firstName: createUserDto.firstName,
        lastName: createUserDto.lastName,
        email,
        password: hashPassword,
        country: createUserDto.country,
        address: createUserDto.address,
        appartment: createUserDto.appartment,
        city: createUserDto.city,
        postcode: createUserDto.postcode,
        phone: createUserDto.phone,
        isVerified: true,
      },
      select: SAFE_USER_SELECT,
    });
  }

  async getAllUser(params: IFilterParams, options: IOptions) {
    const { page, limit, skip, sortBy, sortOrder } = paginationHelper(options, [
      'createdAt',
      'updatedAt',
      'firstName',
      'email',
      'country',
    ]);

    const extra: Record<string, any> = {};
    if (params.isBlocked !== undefined) {
      extra.isBlocked = params.isBlocked === 'true' || params.isBlocked === true;
    }
    if (params.status !== undefined) {
      extra.status = params.status === 'true' || params.status === true;
    }

    const cleanParams: IFilterParams = { ...params };
    delete cleanParams.isBlocked;
    delete cleanParams.status;

    const whereCondition = buildWhereConditions(
      cleanParams,
      ['firstName', 'lastName', 'email', 'country'],
      extra,
    );

    const [result, total] = await Promise.all([
      this.prisma.user.findMany({
        where: whereCondition,
        select: SAFE_USER_SELECT,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.user.count({ where: whereCondition }),
    ]);

    return {
      data: result,
      meta: { total, page, limit },
    };
  }

  async getMyProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: SAFE_USER_SELECT,
    });
    if (!user) throw new HttpException('User not found', 404);
    return user;
  }

  async switchMode(userId: string, mode: ActiveMode) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { seller: true },
    });
    if (!user) throw new HttpException('User not found', 404);

    if (mode === ActiveMode.seller && !user.seller) {
      throw new BadRequestException(
        'Please create your shop first to switch to seller mode',
      );
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: {
        activeMode: mode,
        role:
          user.role === UserRole.admin
            ? UserRole.admin
            : mode === ActiveMode.seller
              ? UserRole.seller
              : user.seller
                ? UserRole.seller
                : UserRole.buyer,
      },
      select: SAFE_USER_SELECT,
    });
  }

  async updateMyProfile(
    userId: string,
    dto: UpdateProfileDto,
    file?: Express.Multer.File,
  ) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new HttpException('User not found', 404);

    let imageUrl: string | undefined;
    if (file && file.buffer) {
      const { url } = await fileUpload.uploadToCloudinary(file, {
        folder: 'ovanoa/users',
        maxWidth: 600,
        maxHeight: 600,
      });
      imageUrl = url;
    }

    const data: Record<string, any> = {};
    const fields: (keyof UpdateProfileDto)[] = [
      'firstName',
      'lastName',
      'username',
      'country',
      'address',
      'appartment',
      'city',
      'postcode',
      'phone',
      'gender',
    ];
    for (const f of fields) {
      if (dto[f] !== undefined) data[f] = dto[f];
    }
    if (dto.dateOfBirth) {
      data.dateOfBirth = new Date(dto.dateOfBirth);
    }
    if (imageUrl) {
      data.image = imageUrl;
    }

    return this.prisma.user.update({
      where: { id: userId },
      data,
      select: SAFE_USER_SELECT,
    });
  }

  async setUserBlocked(id: string, isBlocked: boolean) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new HttpException('User not found', 404);
    if (user.role === UserRole.admin) {
      throw new BadRequestException('Cannot block an admin user');
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: { isBlocked, status: !isBlocked },
      select: SAFE_USER_SELECT,
    });

    await this.prisma.notification.create({
      data: {
        userId: id,
        type: NotificationType.system,
        title: isBlocked ? 'Account Suspended' : 'Account Restored',
        message: isBlocked
          ? 'Your account has been restricted by an administrator. Contact support for help.'
          : 'Your account has been unblocked and restored.',
        link: '/',
      },
    });

    return updated;
  }

  async deleteUser(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new HttpException('User not found', 404);
    if (user.role === UserRole.admin) {
      throw new BadRequestException('Cannot delete an admin user');
    }

    await this.prisma.user.delete({ where: { id } });
    return { id };
  }
}
