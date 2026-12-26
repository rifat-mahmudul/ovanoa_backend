import { randomUUID } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { UserRole, UserStatus } from "../../generated/prisma/client.js";
import { env } from "../../config/env.config.js";
import { prisma } from "../../lib/prisma.js";
import { ApiError } from "../../utils/ApiError.js";
import { HTTP_STATUS } from "../../constants/http-status.constants.js";
import {
  generateCsrfToken,
  hashRefreshToken,
  signAccessToken,
  signRefreshToken,
} from "./auth.tokens.js";
import type { SessionMeta } from "./auth.types.js";

const googleClient = new OAuth2Client();

export const googleLoginUser = async (idToken: string, meta: SessionMeta) => {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!clientId) {
    throw new ApiError(
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      "Google sign-in is not configured.",
    );
  }

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: clientId,
    });
    payload = ticket.getPayload();
  } catch {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Invalid Google sign-in token.");
  }

  if (!payload?.email || !payload.email_verified) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      "Your Google account email is not verified.",
    );
  }

  const email = payload.email.toLowerCase().trim();
  let user = await prisma.user.findUnique({ where: { email } });

  if (user && user.role !== UserRole.USER) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      "Staff accounts must sign in with email and password.",
    );
  }
  if (user && user.status !== UserStatus.ACTIVE) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      "Your account is not active. Please contact support.",
    );
  }

  if (!user) {
    user = await prisma.user.create({
      data: {
        name: (payload.name || email.split("@")[0]).slice(0, 100),
        email,
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
        avatar: payload.picture ?? null,
      },
    });
  }

  const tokenId = randomUUID();
  const familyId = randomUUID();
  const expiresAt = new Date(
    Date.now() + env.JWT_REFRESH_EXPIRES_IN_SECONDS * 1000,
  );
  const refreshToken = signRefreshToken({
    userId: user.id,
    tokenId,
    familyId,
  });
  await prisma.refreshToken.create({
    data: {
      id: tokenId,
      userId: user.id,
      familyId,
      tokenHash: hashRefreshToken(refreshToken),
      expiresAt,
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
    },
  });

  const { password: _password, tokenVersion, ...safeUser } = user;
  return {
    user: safeUser,
    accessToken: signAccessToken(user.id, user.role, tokenVersion),
    refreshToken,
    csrfToken: generateCsrfToken(),
    expiresIn: env.JWT_ACCESS_EXPIRES_IN_SECONDS,
  };
};
