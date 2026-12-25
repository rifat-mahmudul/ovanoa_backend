import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { UserRole } from 'prisma/generated/prisma/enums';
import { AuthGuard } from 'src/app/middlewares/auth.guard';
import { CreateRatingDto } from './dto/create-rating.dto';
import { RatingService } from './rating.service';

@ApiTags('Website Ratings')
@Controller('rating')
export class RatingController {
  constructor(private readonly ratingService: RatingService) {}

  @Post()
  @ApiOperation({ summary: 'Submit website rating' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard())
  @HttpCode(HttpStatus.CREATED)
  async create(@Req() req: Request, @Body() dto: CreateRatingDto) {
    const data = await this.ratingService.create(req.user!.id, dto);
    return { message: 'Thank you for rating Ovanoa!', data };
  }

  @Get()
  @ApiOperation({ summary: 'Get all website ratings (Admin only)' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard(UserRole.admin))
  async findAll() {
    const data = await this.ratingService.findAll();
    return { message: 'Ratings fetched successfully', data };
  }
}
