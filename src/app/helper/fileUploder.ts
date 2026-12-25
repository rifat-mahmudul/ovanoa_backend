/* eslint-disable @typescript-eslint/prefer-promise-reject-errors */
import { BadRequestException, HttpException } from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';
import { memoryStorage } from 'multer';
import streamifier from 'streamifier';
import config from '../config';

cloudinary.config({
  cloud_name: config.cloudinary.name,
  api_key: config.cloudinary.apiKey,
  api_secret: config.cloudinary.apiSecret,
});

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const ALLOWED_MEDIA_MIME = new Set([
  ...ALLOWED_IMAGE_MIME,
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

const ALLOWED_DOC_MIME = new Set([
  ...ALLOWED_IMAGE_MIME,
  'application/pdf',
]);

const makeUploadConfig = (
  allowedMime: Set<string>,
  maxFileSize = 10 * 1024 * 1024,
) => ({
  storage: memoryStorage(),
  limits: {
    fileSize: maxFileSize,
  },
  fileFilter: (
    _req: Express.Request,
    file: Express.Multer.File,
    cb: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    if (!allowedMime.has(file.mimetype)) {
      return cb(
        new BadRequestException(
          `Unsupported file type: ${file.mimetype}`,
        ) as unknown as Error,
        false,
      );
    }
    cb(null, true);
  },
});

const uploadConfig = makeUploadConfig(ALLOWED_IMAGE_MIME, 10 * 1024 * 1024);
const mediaUploadConfig = makeUploadConfig(
  ALLOWED_MEDIA_MIME,
  50 * 1024 * 1024,
);
const docUploadConfig = makeUploadConfig(ALLOWED_DOC_MIME, 15 * 1024 * 1024);

interface UploadOptions {
  folder?: string;
  resourceType?: 'auto' | 'image' | 'video' | 'raw';
  maxWidth?: number;
  maxHeight?: number;
}

const uploadToCloudinary = async (
  file: Express.Multer.File,
  options: UploadOptions = {},
): Promise<{ url: string; public_id: string }> => {
  if (!file || !file.buffer || !Buffer.isBuffer(file.buffer)) {
    throw new HttpException('Invalid file: file buffer is required', 400);
  }
  const {
    folder = 'ovanoa',
    resourceType = 'auto',
    maxWidth = 1600,
    maxHeight = 1600,
  } = options;

  return new Promise((resolve, reject) => {
    const isVideo = file.mimetype.startsWith('video/');
    const isPdf = file.mimetype === 'application/pdf';

    const uploadOptions: Record<string, any> = {
      folder,
      resource_type: isPdf ? 'raw' : isVideo ? 'video' : resourceType,
    };

    if (!isVideo && !isPdf) {
      uploadOptions.transformation = {
        width: maxWidth,
        height: maxHeight,
        crop: 'limit',
        quality: 'auto',
      };
    }

    const uploadStream = cloudinary.uploader.upload_stream(
      uploadOptions,
      (error, result) => {
        if (error) return reject(error);
        if (!result) {
          return reject(new Error('Upload failed - no result returned'));
        }
        resolve({
          url: result.secure_url,
          public_id: result.public_id,
        });
      },
    );

    uploadStream.on('error', (err) => reject(err));

    const readStream = streamifier.createReadStream(file.buffer);
    readStream.on('error', (err) => reject(err));
    readStream.pipe(uploadStream);
  });
};

const deleteFromCloudinary = async (public_id: string): Promise<void> => {
  if (!public_id) return;
  try {
    await cloudinary.uploader.destroy(public_id);
  } catch (error) {
    console.error('Cloudinary delete failed:', error);
  }
};

export const fileUpload = {
  uploadToCloudinary,
  deleteFromCloudinary,
  uploadConfig,
  mediaUploadConfig,
  docUploadConfig,
};
