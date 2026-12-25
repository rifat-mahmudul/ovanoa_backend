import {
  Controller,
  Get,
  Param,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AuthGuard } from 'src/app/middlewares/auth.guard';
import { NotificationService } from './notification.service';

@ApiTags('Notifications')
@Controller('notification')
@UseGuards(AuthGuard())
@ApiBearerAuth('access-token')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Get()
  @ApiOperation({ summary: 'Get my notifications' })
  async getMyNotifications(@Req() req: Request) {
    const data = await this.notificationService.getMyNotifications(
      req.user!.id,
    );
    return { message: 'Notifications fetched', data };
  }

  @Patch('read-all')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  async markAllRead(@Req() req: Request) {
    const data = await this.notificationService.markAllRead(req.user!.id);
    return { message: 'All notifications marked as read', data };
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark notification as read' })
  async markRead(@Req() req: Request, @Param('id') id: string) {
    const data = await this.notificationService.markRead(req.user!.id, id);
    return { message: 'Notification marked as read', data };
  }
}
