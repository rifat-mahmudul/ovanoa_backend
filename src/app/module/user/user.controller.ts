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
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { UserRole } from 'prisma/generated/prisma/enums';
import { fileUpload } from 'src/app/helper/fileUploder';
import pick from 'src/app/helper/pick';
import { AuthGuard } from 'src/app/middlewares/auth.guard';
import {
  CreateUserDto,
  SwitchModeDto,
  UpdateProfileDto,
} from './dto/create-user.dto';
import { UserService } from './user.service';

@ApiTags('user')
@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  @ApiOperation({ summary: 'Create user (Admin only)' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard(UserRole.admin))
  @HttpCode(HttpStatus.CREATED)
  async createUser(@Body() createUserDto: CreateUserDto) {
    const result = await this.userService.createUser(createUserDto);
    return {
      message: 'User created successfully',
      data: result,
    };
  }

  @Get()
  @ApiOperation({ summary: 'Get all users (Admin only)' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard(UserRole.admin))
  @ApiQuery({ name: 'searchTerm', type: String, required: false })
  @ApiQuery({ name: 'role', type: String, required: false })
  @ApiQuery({ name: 'email', type: String, required: false })
  @ApiQuery({ name: 'country', type: String, required: false })
  @ApiQuery({ name: 'isBlocked', type: Boolean, required: false })
  @ApiQuery({ name: 'status', type: Boolean, required: false })
  @ApiQuery({ name: 'page', type: Number, required: false })
  @ApiQuery({ name: 'limit', type: Number, required: false })
  @ApiQuery({ name: 'sortBy', type: String, required: false })
  @ApiQuery({ name: 'sortOrder', type: String, required: false })
  @HttpCode(HttpStatus.OK)
  async getAllUser(@Req() req: Request) {
    const filters = pick(req.query, [
      'searchTerm',
      'role',
      'email',
      'country',
      'isBlocked',
      'status',
    ]);
    const options = pick(req.query, ['page', 'limit', 'sortBy', 'sortOrder']);
    const result = await this.userService.getAllUser(filters, options);
    return {
      message: 'Users fetched successfully',
      meta: result.meta,
      data: result.data,
    };
  }

  @Get('me')
  @ApiOperation({ summary: 'Get my profile' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard())
  @HttpCode(HttpStatus.OK)
  async getMyProfile(@Req() req: Request) {
    const result = await this.userService.getMyProfile(req.user!.id);
    return {
      message: 'Profile fetched successfully',
      data: result,
    };
  }

  @Patch('switch-mode')
  @ApiOperation({ summary: 'Switch between buyer and seller mode' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard())
  @HttpCode(HttpStatus.OK)
  async switchMode(@Req() req: Request, @Body() dto: SwitchModeDto) {
    const result = await this.userService.switchMode(req.user!.id, dto.mode);
    return {
      message: `Switched to ${dto.mode} mode`,
      data: result,
    };
  }

  @Patch('update-profile')
  @ApiOperation({ summary: 'Update my profile' })
  @ApiBearerAuth('access-token')
  @ApiConsumes('multipart/form-data')
  @UseGuards(AuthGuard())
  @UseInterceptors(FileInterceptor('image', fileUpload.uploadConfig))
  @HttpCode(HttpStatus.OK)
  async updateMyProfile(
    @Req() req: Request,
    @Body() dto: UpdateProfileDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const result = await this.userService.updateMyProfile(
      req.user!.id,
      dto,
      file,
    );
    return {
      message: 'Profile updated successfully',
      data: result,
    };
  }

  @Patch(':id/block')
  @ApiOperation({ summary: 'Block user (Admin only)' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard(UserRole.admin))
  @HttpCode(HttpStatus.OK)
  async blockUser(@Param('id') id: string) {
    const result = await this.userService.setUserBlocked(id, true);
    return {
      message: 'User blocked successfully',
      data: result,
    };
  }

  @Patch(':id/unblock')
  @ApiOperation({ summary: 'Unblock user (Admin only)' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard(UserRole.admin))
  @HttpCode(HttpStatus.OK)
  async unblockUser(@Param('id') id: string) {
    const result = await this.userService.setUserBlocked(id, false);
    return {
      message: 'User unblocked successfully',
      data: result,
    };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete user (Admin only)' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard(UserRole.admin))
  @HttpCode(HttpStatus.OK)
  async deleteUser(@Param('id') id: string) {
    const result = await this.userService.deleteUser(id);
    return {
      message: 'User deleted successfully',
      data: result,
    };
  }
}
