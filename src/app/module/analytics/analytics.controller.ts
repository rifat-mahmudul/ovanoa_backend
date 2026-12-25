import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { UserRole } from 'prisma/generated/prisma/enums';
import { AuthGuard } from 'src/app/middlewares/auth.guard';
import { AnalyticsService } from './analytics.service';

@ApiTags('Analytics')
@Controller('analytics')
@ApiBearerAuth('access-token')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('seller')
  @ApiOperation({ summary: 'Seller dashboard KPIs, viewing report & viewers' })
  @ApiQuery({
    name: 'period',
    required: false,
    enum: ['day', 'week', 'month', 'year'],
  })
  @UseGuards(AuthGuard(UserRole.seller, UserRole.admin))
  async getSellerDashboard(
    @Req() req: Request,
    @Query('period') period?: 'day' | 'week' | 'month' | 'year',
  ) {
    const data = await this.analyticsService.getSellerDashboard(
      req.user!.id,
      period || 'month',
    );
    return { message: 'Seller analytics fetched', data };
  }

  @Get('admin')
  @ApiOperation({ summary: 'Admin dashboard KPIs & joining report' })
  @ApiQuery({
    name: 'period',
    required: false,
    enum: ['day', 'week', 'month', 'year'],
  })
  @UseGuards(AuthGuard(UserRole.admin))
  async getAdminDashboard(
    @Query('period') period?: 'day' | 'week' | 'month' | 'year',
  ) {
    const data = await this.analyticsService.getAdminDashboard(
      period || 'year',
    );
    return { message: 'Admin analytics fetched', data };
  }
}
