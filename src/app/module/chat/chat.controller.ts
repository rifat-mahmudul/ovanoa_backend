import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { fileUpload } from 'src/app/helper/fileUploder';
import { AuthGuard } from 'src/app/middlewares/auth.guard';
import { ChatService } from './chat.service';
import { SendMessageDto, StartConversationDto } from './dto/chat.dto';

@ApiTags('Chat')
@Controller('chat')
@UseGuards(AuthGuard())
@ApiBearerAuth('access-token')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('conversations')
  @ApiOperation({ summary: 'Start or get a conversation' })
  @HttpCode(HttpStatus.OK)
  async startConversation(
    @Req() req: Request,
    @Body() dto: StartConversationDto,
  ) {
    const data = await this.chatService.startConversation(
      req.user!.id,
      dto.targetUserId,
      dto.productId,
    );
    return { message: 'Conversation ready', data };
  }

  @Get('conversations')
  @ApiOperation({ summary: 'List my conversations' })
  async getConversations(@Req() req: Request) {
    const data = await this.chatService.getConversations(req.user!.id);
    return { message: 'Conversations fetched', data };
  }

  @Get('conversations/:id/messages')
  @ApiOperation({ summary: 'Get messages in a conversation' })
  async getMessages(@Req() req: Request, @Param('id') id: string) {
    const data = await this.chatService.getMessages(req.user!.id, id);
    return { message: 'Messages fetched', data };
  }

  @Post('conversations/:id/messages')
  @ApiOperation({ summary: 'Send message (with optional image attachments)' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileFieldsInterceptor(
      [{ name: 'attachments', maxCount: 5 }],
      fileUpload.uploadConfig,
    ),
  )
  @HttpCode(HttpStatus.CREATED)
  async sendMessage(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() dto: SendMessageDto,
    @UploadedFiles() files?: { attachments?: Express.Multer.File[] },
  ) {
    const data = await this.chatService.sendMessage(
      req.user!.id,
      id,
      dto.content,
      files?.attachments,
    );
    return { message: 'Message sent', data };
  }

  @Patch('conversations/:id/read')
  @ApiOperation({ summary: 'Mark conversation messages as read' })
  async markRead(@Req() req: Request, @Param('id') id: string) {
    const data = await this.chatService.markRead(req.user!.id, id);
    return { message: 'Messages marked as read', data };
  }
}
