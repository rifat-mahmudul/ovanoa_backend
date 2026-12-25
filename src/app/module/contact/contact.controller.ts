import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { UserRole } from 'prisma/generated/prisma/enums';
import pick from 'src/app/helper/pick';
import { AuthGuard } from 'src/app/middlewares/auth.guard';
import { ContactService } from './contact.service';
import { CreateContactDto } from './dto/create-contact.dto';

@ApiTags('Contact Support')
@Controller('contact')
export class ContactController {
  constructor(private readonly contactService: ContactService) {}

  @Post()
  @ApiOperation({ summary: 'Submit contact support message (Public)' })
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() dto: CreateContactDto) {
    const data = await this.contactService.create(dto);
    return { message: 'Message sent successfully', data };
  }

  @Get()
  @ApiOperation({ summary: 'Get all contact support messages (Admin only)' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard(UserRole.admin))
  @ApiQuery({ name: 'searchTerm', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'sortOrder', required: false })
  async findAll(@Req() req: Request) {
    const filters = pick(req.query, ['searchTerm']);
    const options = pick(req.query, ['page', 'limit', 'sortBy', 'sortOrder']);
    const result = await this.contactService.findAll(filters, options);
    return {
      message: 'Contact messages fetched successfully',
      meta: result.meta,
      data: result.data,
    };
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark contact message as read (Admin only)' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard(UserRole.admin))
  async markRead(@Param('id') id: string) {
    const data = await this.contactService.markRead(id);
    return { message: 'Marked as read', data };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete contact message (Admin only)' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard(UserRole.admin))
  async remove(@Param('id') id: string) {
    const data = await this.contactService.remove(id);
    return { message: 'Message deleted', data };
  }
}
