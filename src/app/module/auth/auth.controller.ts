import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { AuthGuard, OptionalAuthGuard } from 'src/app/middlewares/auth.guard';
import { AuthService } from './auth.service';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  GoogleAuthDto,
  LoginAuthDto,
  ResendOtpDto,
  ResetPasswordDto,
  SetCountryDto,
  SetPasswordDto,
  SignupDto,
  VerifyEmailDto,
} from './dto/create-auth.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('signup')
  @ApiOperation({ summary: 'User Signup (Send OTP)' })
  @ApiBody({ type: SignupDto })
  @HttpCode(HttpStatus.CREATED)
  async signup(@Body() dto: SignupDto) {
    const result = await this.authService.signup(dto.email);
    return {
      message: 'OTP sent to your email',
      data: result.email,
    };
  }

  @Post('resend-otp')
  @ApiOperation({ summary: 'Resend OTP for Signup or Forgot Password' })
  @ApiBody({ type: ResendOtpDto })
  @HttpCode(HttpStatus.OK)
  async resendOtp(@Body() dto: ResendOtpDto) {
    const result = await this.authService.resendOtp(dto.email, dto.purpose);
    return {
      message: 'OTP resent to your email',
      data: result,
    };
  }

  @Post('signup-verify')
  @ApiOperation({ summary: 'Verify Signup OTP' })
  @ApiBody({ type: VerifyEmailDto })
  @HttpCode(HttpStatus.OK)
  async signupVerify(@Body() dto: VerifyEmailDto) {
    const result = await this.authService.signupVerify(dto);
    return {
      message: 'Email verified successfully',
      data: result,
    };
  }

  @Patch('set-password')
  @ApiOperation({ summary: 'Complete Signup (set password)' })
  @ApiBody({ type: SetPasswordDto })
  @HttpCode(HttpStatus.OK)
  async setPassword(
    @Body() dto: SetPasswordDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.setPassword(dto, res);
    return {
      message: 'Password set successfully',
      data: result,
    };
  }

  @Patch('set-country')
  @ApiOperation({ summary: 'Complete Signup (set country)' })
  @ApiBody({ type: SetCountryDto })
  @UseGuards(OptionalAuthGuard())
  @HttpCode(HttpStatus.OK)
  async setCountry(@Body() dto: SetCountryDto, @Req() req: Request) {
    const result = await this.authService.setCountry({
      email: dto.email,
      country: dto.country,
      setupToken: dto.setupToken,
      authenticatedUserId: req.user?.id,
    });
    return {
      message: 'Country saved successfully',
      data: result,
    };
  }

  @Post('login')
  @ApiOperation({ summary: 'User Login' })
  @ApiBody({ type: LoginAuthDto })
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() loginDto: LoginAuthDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const data = await this.authService.login(loginDto, res);
    return {
      message: 'Login successful',
      data,
    };
  }

  @Post('google')
  @ApiOperation({ summary: 'Continue with Google (ID token verification)' })
  @ApiBody({ type: GoogleAuthDto })
  @HttpCode(HttpStatus.OK)
  async googleLogin(
    @Body() dto: GoogleAuthDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const data = await this.authService.googleLogin(dto.idToken, res);
    return {
      message: 'Signed in with Google',
      data,
    };
  }

  @Get('me')
  @ApiOperation({ summary: 'Get authenticated user profile' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard())
  @HttpCode(HttpStatus.OK)
  async getMe(@Req() req: Request) {
    const data = await this.authService.getMe(req.user!.id);
    return {
      message: 'User profile fetched successfully',
      data,
    };
  }

  @Post('refresh-token')
  @ApiOperation({ summary: 'Refresh Access Token' })
  @HttpCode(HttpStatus.OK)
  async refreshToken(@Res({ passthrough: true }) res: Response) {
    const data = await this.authService.refreshToken(res);
    return {
      message: 'Token refreshed',
      data,
    };
  }

  @Post('logout')
  @ApiOperation({ summary: 'User Logout' })
  @HttpCode(HttpStatus.OK)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie('refreshToken', {
      path: '/',
      ...(process.env.COOKIE_DOMAIN
        ? { domain: process.env.COOKIE_DOMAIN }
        : {}),
    });
    return { message: 'Logout successful', data: null };
  }

  @Post('forgot-password')
  @ApiOperation({ summary: 'Send OTP for Password Reset' })
  @ApiBody({ type: ForgotPasswordDto })
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    const result = await this.authService.forgotPassword(dto.email);
    return {
      message: 'If this email exists, an OTP has been sent',
      data: result,
    };
  }

  @Post('verify-email')
  @ApiOperation({ summary: 'Verify OTP for Password Reset' })
  @ApiBody({ type: VerifyEmailDto })
  @HttpCode(HttpStatus.OK)
  async verifyEmail(@Body() dto: VerifyEmailDto) {
    const result = await this.authService.verifyEmail(dto.email, dto.otp);
    return {
      message: 'OTP verified successfully',
      data: result,
    };
  }

  @Post('reset-password')
  @ApiOperation({ summary: 'Reset Password' })
  @ApiBody({ type: ResetPasswordDto })
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() dto: ResetPasswordDto) {
    const result = await this.authService.resetPasswordChange(
      dto.email,
      dto.newPassword,
      dto.setupToken,
    );
    return {
      message: 'Password reset successful',
      data: result,
    };
  }

  @Post('change-password')
  @ApiOperation({ summary: 'Change Password (Logged in user)' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard())
  @ApiBody({ type: ChangePasswordDto })
  @HttpCode(HttpStatus.OK)
  async changePassword(@Req() req: Request, @Body() dto: ChangePasswordDto) {
    const result = await this.authService.changePassword(
      req.user!.id,
      dto.oldPassword,
      dto.newPassword,
    );
    return {
      message: 'Password changed successfully',
      data: result,
    };
  }
}
