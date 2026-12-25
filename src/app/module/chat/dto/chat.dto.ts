import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID } from 'class-validator';

export class StartConversationDto {
  @ApiProperty({ description: 'Target user ID (seller owner or buyer)' })
  @IsUUID()
  targetUserId!: string;

  @ApiPropertyOptional({ description: 'Optional product context ID' })
  @IsOptional()
  @IsUUID()
  productId?: string;
}

export class SendMessageDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  content?: string;

  @ApiPropertyOptional({
    type: 'array',
    items: { type: 'string', format: 'binary' },
  })
  @IsOptional()
  attachments?: any[];
}
