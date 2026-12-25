import { Injectable, NotFoundException } from '@nestjs/common';
import { NotificationType, UserRole } from 'prisma/generated/prisma/enums';
import buildWhereConditions from 'src/app/helper/buildWhereConditions';
import paginationHelper, { IOptions } from 'src/app/helper/pagenation';
import { IFilterParams } from 'src/app/helper/pick';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateContactDto } from './dto/create-contact.dto';

@Injectable()
export class ContactService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateContactDto) {
    const contact = await this.prisma.contactSupport.create({
      data: {
        name: dto.name.trim(),
        email: dto.email.trim().toLowerCase(),
        phone: dto.phone?.trim(),
        message: dto.message.trim(),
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
          type: NotificationType.contact_support,
          title: 'New Contact Support Message',
          message: `${contact.name} (${contact.email}) sent a support inquiry.`,
          link: '/admin/contact-support',
        })),
      });
    }

    return contact;
  }

  async findAll(params: IFilterParams, options: IOptions) {
    const { page, limit, skip, sortBy, sortOrder } = paginationHelper(options, [
      'createdAt',
      'name',
      'email',
    ]);
    const where = buildWhereConditions(params, ['name', 'email', 'message']);

    const [data, total] = await Promise.all([
      this.prisma.contactSupport.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.contactSupport.count({ where }),
    ]);

    return { meta: { page, limit, total }, data };
  }

  async markRead(id: string) {
    const existing = await this.prisma.contactSupport.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Message not found');
    return this.prisma.contactSupport.update({
      where: { id },
      data: { isRead: true },
    });
  }

  async remove(id: string) {
    const existing = await this.prisma.contactSupport.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Message not found');
    return this.prisma.contactSupport.delete({ where: { id } });
  }
}
