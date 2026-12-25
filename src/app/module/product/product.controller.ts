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
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { ProductStatus, UserRole } from 'prisma/generated/prisma/enums';
import { fileUpload } from 'src/app/helper/fileUploder';
import pick from 'src/app/helper/pick';
import { AuthGuard, OptionalAuthGuard } from 'src/app/middlewares/auth.guard';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductService } from './product.service';

type RawProductFiles = {
  thumbnail?: Express.Multer.File[];
  pictures?: Express.Multer.File[];
  videos?: Express.Multer.File[];
};

const PRODUCT_FILE_FIELDS = [
  { name: 'thumbnail', maxCount: 1 },
  { name: 'pictures', maxCount: 10 },
  { name: 'videos', maxCount: 3 },
];

@ApiTags('product')
@Controller('product')
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  @Post()
  @ApiOperation({ summary: 'Create product (Seller)' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard(UserRole.seller, UserRole.admin))
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileFieldsInterceptor(PRODUCT_FILE_FIELDS, fileUpload.mediaUploadConfig),
  )
  @HttpCode(HttpStatus.CREATED)
  async createProduct(
    @Req() req: Request,
    @Body() dto: CreateProductDto,
    @UploadedFiles() files?: RawProductFiles,
  ) {
    const data = await this.productService.createProduct(req.user!.id, dto, {
      thumbnail: files?.thumbnail?.[0],
      pictures: files?.pictures?.filter((f) => f.size > 0),
      videos: files?.videos?.filter((f) => f.size > 0),
    });
    return { message: 'Product submitted for approval', data };
  }

  @Get()
  @ApiOperation({ summary: 'Get all approved products (Public)' })
  @ApiQuery({ name: 'searchTerm', required: false })
  @ApiQuery({ name: 'categoryId', required: false })
  @ApiQuery({ name: 'sellerId', required: false })
  @ApiQuery({ name: 'minPrice', required: false })
  @ApiQuery({ name: 'maxPrice', required: false })
  @ApiQuery({ name: 'bestDeals', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'sortBy', required: false })
  @ApiQuery({ name: 'sortOrder', required: false })
  async getAllProducts(@Req() req: Request) {
    const filters = pick(req.query, [
      'searchTerm',
      'categoryId',
      'sellerId',
      'minPrice',
      'maxPrice',
      'bestDeals',
    ]);
    const options = pick(req.query, ['page', 'limit', 'sortBy', 'sortOrder']);
    const result = await this.productService.getAllProducts(
      filters,
      options,
      false,
    );
    return {
      message: 'Products retrieved successfully',
      meta: result.meta,
      data: result.data,
    };
  }

  @Get('my-products')
  @ApiOperation({ summary: 'Get current seller products' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard(UserRole.seller, UserRole.admin))
  async getMyProducts(@Req() req: Request) {
    const filters = pick(req.query, ['searchTerm', 'status', 'categoryId']);
    const options = pick(req.query, ['page', 'limit', 'sortBy', 'sortOrder']);
    const result = await this.productService.getMyProducts(
      req.user!.id,
      filters,
      options,
    );
    return {
      message: 'My products retrieved successfully',
      meta: result.meta,
      data: result.data,
    };
  }

  @Get('admin')
  @ApiOperation({ summary: 'Get all products including pending (Admin only)' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard(UserRole.admin))
  async getAllProductsAdmin(@Req() req: Request) {
    const filters = pick(req.query, [
      'searchTerm',
      'status',
      'categoryId',
      'sellerId',
    ]);
    const options = pick(req.query, ['page', 'limit', 'sortBy', 'sortOrder']);
    const result = await this.productService.getAllProducts(
      filters,
      options,
      true,
    );
    return {
      message: 'Products retrieved successfully',
      meta: result.meta,
      data: result.data,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get product by id (logs view)' })
  @UseGuards(OptionalAuthGuard())
  async getProductById(@Param('id') id: string, @Req() req: Request) {
    const data = await this.productService.getProductById(
      id,
      req.user?.id,
      req.user?.role,
    );
    return { message: 'Product retrieved successfully', data };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update product (Owner or Admin)' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard(UserRole.seller, UserRole.admin))
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileFieldsInterceptor(PRODUCT_FILE_FIELDS, fileUpload.mediaUploadConfig),
  )
  async updateProduct(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() dto: UpdateProductDto,
    @UploadedFiles() files?: RawProductFiles,
  ) {
    const data = await this.productService.updateProduct(
      req.user!.id,
      req.user!.role,
      id,
      dto,
      {
        thumbnail: files?.thumbnail?.[0],
        pictures: files?.pictures?.filter((f) => f.size > 0),
        videos: files?.videos?.filter((f) => f.size > 0),
      },
    );
    return { message: 'Product updated successfully', data };
  }

  @Patch(':id/approve')
  @ApiOperation({ summary: 'Approve product (Admin only)' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard(UserRole.admin))
  async approveProduct(@Param('id') id: string) {
    const data = await this.productService.adminUpdateStatus(
      id,
      ProductStatus.approved,
    );
    return { message: 'Product approved successfully', data };
  }

  @Patch(':id/reject')
  @ApiOperation({ summary: 'Reject product (Admin only)' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard(UserRole.admin))
  async rejectProduct(@Param('id') id: string) {
    const data = await this.productService.adminUpdateStatus(
      id,
      ProductStatus.rejected,
    );
    return { message: 'Product rejected successfully', data };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete product (Owner or Admin)' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard(UserRole.seller, UserRole.admin))
  async deleteProduct(@Req() req: Request, @Param('id') id: string) {
    const data = await this.productService.deleteProduct(
      req.user!.id,
      req.user!.role,
      id,
    );
    return { message: 'Product deleted successfully', data };
  }
}
