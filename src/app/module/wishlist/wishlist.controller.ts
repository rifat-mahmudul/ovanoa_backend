import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AuthGuard } from 'src/app/middlewares/auth.guard';
import { WishlistService } from './wishlist.service';

@ApiTags('Wishlist')
@Controller('wishlist')
@UseGuards(AuthGuard())
@ApiBearerAuth('access-token')
export class WishlistController {
  constructor(private readonly wishlistService: WishlistService) {}

  @Get()
  @ApiOperation({ summary: 'Get current user wishlist' })
  async getMyWishlist(@Req() req: Request) {
    const data = await this.wishlistService.getMyWishlist(req.user!.id);
    return { message: 'Wishlist fetched successfully', data };
  }

  @Post(':productId')
  @ApiOperation({ summary: 'Toggle product in wishlist' })
  @HttpCode(HttpStatus.OK)
  async toggle(@Req() req: Request, @Param('productId') productId: string) {
    const data = await this.wishlistService.toggleWishlist(
      req.user!.id,
      productId,
    );
    return {
      message: data.wishlisted ? 'Added to wishlist' : 'Removed from wishlist',
      data,
    };
  }

  @Delete(':productId')
  @ApiOperation({ summary: 'Remove single item from wishlist' })
  async remove(@Req() req: Request, @Param('productId') productId: string) {
    const data = await this.wishlistService.removeItem(req.user!.id, productId);
    return { message: 'Removed from wishlist', data };
  }

  @Delete()
  @ApiOperation({ summary: 'Delete selected or all wishlist items' })
  async clear(@Req() req: Request, @Body() body: { productIds?: string[] }) {
    const data = await this.wishlistService.clearWishlist(
      req.user!.id,
      body?.productIds,
    );
    return { message: 'Wishlist updated', data };
  }
}
