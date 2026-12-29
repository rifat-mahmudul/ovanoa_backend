import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import axios from 'axios';
import * as bcrypt from 'bcrypt';
import { NotificationType, UserRole } from 'prisma/generated/prisma/enums';
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'crypto';
import type { Response } from 'express';
import config from 'src/app/config';
import { SAFE_USER_SELECT } from 'src/app/helper/safeUser';
import sendMailer from 'src/app/helper/sendMailer';
import { PrismaService } from 'src/prisma/prisma.service';
import { LoginAuthDto } from './dto/create-auth.dto';

const MAX_OTP_ATTEMPTS = 5;
const OTP_EXPIRY_MS = 10 * 60 * 1000;
const SETUP_TOKEN_EXPIRY_MS = 15 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  private hashToken(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }

  private safeEqual(a: string, b: string): boolean {
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    if (bufA.length !== bufB.length) return false;
    return timingSafeEqual(bufA, bufB);
  }

  private generateOtp(): string {
    return randomInt(100000, 1000000).toString();
  }

  private generateSetupToken(): string {
    return randomBytes(32).toString('hex');
  }

  private getSaltRounds(): number {
    const parsed = Number(config.bcryptSaltRounds);
    return Number.isFinite(parsed) && parsed >= 8 ? parsed : 10;
  }

  private signAuthTokens(
    user: { id: string; email: string; role: string },
    res: Response,
  ) {
    const payload = { id: user.id, email: user.email, role: user.role };
    const accessToken = this.jwt.sign(payload, {
      secret: config.jwt.accessTokenSecret,
      expiresIn: (config.jwt.accessTokenExpires || '1d') as any,
    });
    const refreshToken = this.jwt.sign(payload, {
      secret: config.jwt.refreshTokenSecret,
      expiresIn: (config.jwt.refreshTokenExpires || '7d') as any,
    });

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: config.env === 'production',
      sameSite: 'lax',
      path: '/',
      ...(process.env.COOKIE_DOMAIN
        ? { domain: process.env.COOKIE_DOMAIN }
        : {}),
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return { accessToken };
  }

  private async trySendOtpEmail(
    email: string,
    subject: string,
    heading: string,
    otp: string,
  ) {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px;">
        <h2 style="color: #0174e3; margin-top: 0;">${heading}</h2>
        <p style="color: #374151;">Use the verification code below. It expires in 10 minutes.</p>
        <div style="background: #f0f7ff; border-radius: 8px; padding: 16px; text-align: center; margin: 20px 0;">
          <span style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #0a4275;">${otp}</span>
        </div>
        <p style="color: #6b7280; font-size: 13px;">If you did not request this code, you can safely ignore this email.</p>
      </div>
    `;
    await sendMailer({ to: email, subject, html });
  }

  async signup(rawEmail: string) {
    const email = rawEmail.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });

    if (existing && existing.isVerified && existing.password) {
      throw new BadRequestException('An account with this email already exists');
    }

    const otp = this.generateOtp();
    const otpHash = this.hashToken(otp);
    const otpExpiry = new Date(Date.now() + OTP_EXPIRY_MS);

    if (existing) {
      await this.prisma.user.update({
        where: { id: existing.id },
        data: { otp: otpHash, otpExpiry, otpAttempts: 0 },
      });
    } else {
      await this.prisma.user.create({
        data: { email, otp: otpHash, otpExpiry, otpAttempts: 0 },
      });
    }

    await this.trySendOtpEmail(
      email,
      'Verify your Ovanoa email',
      'Email Verification',
      otp,
    );

    return { email };
  }

  async resendOtp(rawEmail: string, purpose: 'signup' | 'forgot' = 'signup') {
    if (purpose === 'forgot') {
      return this.forgotPassword(rawEmail);
    }
    const email = rawEmail.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) throw new BadRequestException('User not found');
    if (user.isVerified && user.password) {
      throw new BadRequestException('Email is already verified');
    }

    const otp = this.generateOtp();
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        otp: this.hashToken(otp),
        otpExpiry: new Date(Date.now() + OTP_EXPIRY_MS),
        otpAttempts: 0,
      },
    });

    await this.trySendOtpEmail(
      email,
      'Your new Ovanoa verification code',
      'Email Verification',
      otp,
    );

    return { email };
  }

  async signupVerify({ email: rawEmail, otp }: { email: string; otp: string }) {
    const email = rawEmail.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user) throw new BadRequestException('Invalid verification request');
    if (user.isVerified && user.password) {
      throw new BadRequestException('Account already verified');
    }
    if (!user.otp || !user.otpExpiry) {
      throw new BadRequestException('No active OTP. Please request a new one');
    }
    if (user.otpAttempts >= MAX_OTP_ATTEMPTS) {
      throw new BadRequestException(
        'Too many invalid attempts. Please resend OTP',
      );
    }
    if (user.otpExpiry < new Date()) {
      throw new BadRequestException('OTP expired. Please request a new one');
    }

    const isValid = this.safeEqual(user.otp, this.hashToken(otp));
    if (!isValid) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { otpAttempts: { increment: 1 } },
      });
      throw new BadRequestException('Invalid OTP');
    }

    const setupToken = this.generateSetupToken();
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        isVerified: true,
        otp: null,
        otpExpiry: null,
        otpAttempts: 0,
        setupToken: this.hashToken(setupToken),
        setupTokenExpiry: new Date(Date.now() + SETUP_TOKEN_EXPIRY_MS),
      },
    });

    return { email, setupToken };
  }

  async setPassword(
    payload: { email: string; password: string; setupToken: string },
    res: Response,
  ) {
    const email = payload.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user || !user.isVerified) {
      throw new BadRequestException('Invalid password setup request');
    }
    if (
      !user.setupToken ||
      !user.setupTokenExpiry ||
      user.setupTokenExpiry < new Date() ||
      !this.safeEqual(user.setupToken, this.hashToken(payload.setupToken))
    ) {
      throw new UnauthorizedException(
        'Verification session expired. Please verify your email again',
      );
    }

    const hashedPassword = await bcrypt.hash(
      payload.password,
      this.getSaltRounds(),
    );

    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        isVerified: true,
        otp: null,
        otpExpiry: null,
        otpAttempts: 0,
        lastLoginAt: new Date(),
      },
      select: SAFE_USER_SELECT,
    });

    const { accessToken } = this.signAuthTokens(updated, res);

    // Send welcome notification to buyer and alert admins
    const admins = await this.prisma.user.findMany({
      where: { role: UserRole.admin },
      select: { id: true },
    });
    await this.prisma.notification.createMany({
      data: [
        {
          userId: updated.id,
          type: NotificationType.system,
          title: 'Welcome to Ovanoa!',
          message:
            'Your account is ready. Explore verified suppliers or create your own shop.',
          link: '/products',
        },
        ...admins.map((admin) => ({
          userId: admin.id,
          type: NotificationType.system,
          title: 'New User Registered',
          message: `${updated.email} just completed signup.`,
          link: '/admin/buyers',
        })),
      ],
    });

    return { accessToken, user: updated };
  }

  async setCountry(payload: {
    email: string;
    country: string;
    setupToken?: string;
    authenticatedUserId?: string;
  }) {
    const email = payload.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user || !user.isVerified) {
      throw new BadRequestException('User not found or not verified');
    }

    const isOwner =
      payload.authenticatedUserId && payload.authenticatedUserId === user.id;
    const hasValidSetupToken =
      payload.setupToken &&
      user.setupToken &&
      user.setupTokenExpiry &&
      user.setupTokenExpiry >= new Date() &&
      this.safeEqual(user.setupToken, this.hashToken(payload.setupToken));

    if (!isOwner && !hasValidSetupToken) {
      throw new UnauthorizedException('Unauthorized country update request');
    }

    return this.prisma.user.update({
      where: { id: user.id },
      data: {
        country: payload.country.trim(),
        setupToken: null,
        setupTokenExpiry: null,
      },
      select: SAFE_USER_SELECT,
    });
  }

  async login(loginDto: LoginAuthDto, res: Response) {
    const email = loginDto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { seller: true },
    });

    if (!user || !user.password) {
      throw new BadRequestException('Invalid email or password');
    }
    if (!user.isVerified) {
      throw new BadRequestException('Please verify your email first');
    }
    if (user.isBlocked) {
      throw new ForbiddenException('Your account has been blocked');
    }

    const match = await bcrypt.compare(loginDto.password, user.password);
    if (!match) throw new BadRequestException('Invalid email or password');

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const safeUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: SAFE_USER_SELECT,
    });

    const { accessToken } = this.signAuthTokens(
      { id: user.id, email: user.email, role: user.role },
      res,
    );

    return { accessToken, user: safeUser };
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: SAFE_USER_SELECT,
    });
    if (!user) throw new HttpException('User not found', 404);
    return user;
  }

  async googleLogin(idToken: string, res: Response) {
    if (!config.google.clientId) {
      throw new BadRequestException(
        'Google login is not configured on the server yet',
      );
    }

    let tokenInfo: {
      sub?: string;
      email?: string;
      email_verified?: string | boolean;
      given_name?: string;
      family_name?: string;
      picture?: string;
      aud?: string;
    };

    try {
      const response = await axios.get('https://oauth2.googleapis.com/tokeninfo', {
        params: { id_token: idToken },
        timeout: 8000,
      });
      tokenInfo = response.data;
    } catch {
      throw new UnauthorizedException('Invalid or expired Google token');
    }

    if (tokenInfo.aud !== config.google.clientId) {
      throw new UnauthorizedException('Google token audience mismatch');
    }

    const emailVerified =
      tokenInfo.email_verified === true || tokenInfo.email_verified === 'true';
    if (!tokenInfo.email || !emailVerified || !tokenInfo.sub) {
      throw new UnauthorizedException('Google email is not verified');
    }

    const email = tokenInfo.email.trim().toLowerCase();
    let user = await this.prisma.user.findFirst({
      where: {
        OR: [{ googleId: tokenInfo.sub }, { email }],
      },
    });

    if (user?.isBlocked) {
      throw new ForbiddenException('Your account has been blocked');
    }

    if (user) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: {
          googleId: user.googleId || tokenInfo.sub,
          isVerified: true,
          firstName: user.firstName || tokenInfo.given_name,
          lastName: user.lastName || tokenInfo.family_name,
          image: user.image || tokenInfo.picture,
          lastLoginAt: new Date(),
        },
      });
    } else {
      user = await this.prisma.user.create({
        data: {
          email,
          googleId: tokenInfo.sub,
          firstName: tokenInfo.given_name,
          lastName: tokenInfo.family_name,
          image: tokenInfo.picture,
          isVerified: true,
          lastLoginAt: new Date(),
        },
      });
    }

    const safeUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: SAFE_USER_SELECT,
    });

    const { accessToken } = this.signAuthTokens(
      { id: user.id, email: user.email, role: user.role },
      res,
    );

    return { accessToken, user: safeUser };
  }

  async refreshToken(res: Response) {
    const token = res.req.cookies?.refreshToken as string | undefined;
    if (!token) throw new UnauthorizedException('No refresh token');

    let decoded: { id: string; email: string; role: string };
    try {
      decoded = this.jwt.verify(token, {
        secret: config.jwt.refreshTokenSecret,
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: decoded.id },
      select: { id: true, email: true, role: true, isBlocked: true },
    });

    if (!user) throw new UnauthorizedException('User not found');
    if (user.isBlocked) {
      throw new ForbiddenException('Your account has been blocked');
    }

    const accessToken = this.jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      {
        secret: config.jwt.accessTokenSecret,
        expiresIn: (config.jwt.accessTokenExpires || '1d') as any,
      },
    );

    return { accessToken };
  }

  async forgotPassword(rawEmail: string) {
    const email = rawEmail.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });
    // Always return generic success message to prevent email enumeration
    if (!user) {
      return { email, sent: true };
    }

    const otp = this.generateOtp();
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        otp: this.hashToken(otp),
        otpExpiry: new Date(Date.now() + OTP_EXPIRY_MS),
        otpAttempts: 0,
        verifiedForget: false,
      },
    });

    await this.trySendOtpEmail(
      user.email,
      'Ovanoa Password Reset OTP',
      'Reset Your Password',
      otp,
    );

    return { email, sent: true };
  }

  async verifyEmail(rawEmail: string, otp: string) {
    const email = rawEmail.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.otp || !user.otpExpiry) {
      throw new BadRequestException('Invalid or expired OTP');
    }
    if (user.otpAttempts >= MAX_OTP_ATTEMPTS) {
      throw new BadRequestException(
        'Too many invalid attempts. Please request a new OTP',
      );
    }
    if (user.otpExpiry < new Date()) {
      throw new BadRequestException('OTP expired. Please request a new one');
    }

    if (!this.safeEqual(user.otp, this.hashToken(otp))) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { otpAttempts: { increment: 1 } },
      });
      throw new BadRequestException('Invalid OTP');
    }

    const setupToken = this.generateSetupToken();
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        otp: null,
        otpExpiry: null,
        otpAttempts: 0,
        verifiedForget: true,
        setupToken: this.hashToken(setupToken),
        setupTokenExpiry: new Date(Date.now() + SETUP_TOKEN_EXPIRY_MS),
      },
    });

    return { email, setupToken };
  }

  async resetPasswordChange(
    rawEmail: string,
    newPassword: string,
    setupToken: string,
  ) {
    const email = rawEmail.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.verifiedForget) {
      throw new BadRequestException('Invalid reset request');
    }
    if (
      !user.setupToken ||
      !user.setupTokenExpiry ||
      user.setupTokenExpiry < new Date() ||
      !this.safeEqual(user.setupToken, this.hashToken(setupToken))
    ) {
      throw new UnauthorizedException(
        'Reset session expired. Please verify OTP again',
      );
    }

    const hashedPassword = await bcrypt.hash(newPassword, this.getSaltRounds());

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        verifiedForget: false,
        setupToken: null,
        setupTokenExpiry: null,
      },
    });

    return { email };
  }

  async changePassword(
    userId: string,
    oldPassword: string,
    newPassword: string,
  ) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new HttpException('User not found', 404);
    if (!user.password) {
      throw new HttpException('User has no password set', 400);
    }

    const isMatch = await bcrypt.compare(oldPassword, user.password);
    if (!isMatch) throw new HttpException('Invalid old password', 400);

    if (oldPassword === newPassword) {
      throw new HttpException(
        'New password cannot be same as old password',
        400,
      );
    }

    const hashedPassword = await bcrypt.hash(newPassword, this.getSaltRounds());
    await this.prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    });

    return { updated: true };
  }
}
