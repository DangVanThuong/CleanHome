import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response, Router } from 'express';
import { AppHttpError, type JwtAuthConfig, requireJwtAuth, requireRoles } from '@cleanhome/shared';

const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

function hasValidImageMagicBytes(buf: Buffer, mime: string): boolean {
  if (buf.length < 12) return false;
  if (mime === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mime === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export function resolveUploadsRootDir(): string {
  return path.resolve(process.cwd(), 'uploads');
}

export function createUploadGatewayRouter(options: { jwtConfig?: JwtAuthConfig }): Router {
  const router = Router();
  const authenticate = requireJwtAuth(options.jwtConfig);
  const imagesDir = path.join(resolveUploadsRootDir(), 'images');

  router.post(
    '/images',
    authenticate,
    requireRoles('ADMIN'),
    express.raw({
      type: ['image/png', 'image/jpeg', 'image/webp'],
      limit: '5mb',
    }),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const rawContentType = (req.headers['content-type'] ?? '')
          .split(';')[0]
          .trim()
          .toLowerCase();
        const ext = ALLOWED_MIME_EXT[rawContentType];
        if (!ext) {
          throw new AppHttpError(
            400,
            'INVALID_IMAGE_TYPE',
            'Chỉ hỗ trợ ảnh định dạng PNG, JPG hoặc WEBP (tối đa 5MB).',
          );
        }

        const bodyBuf = Buffer.isBuffer(req.body) ? req.body : null;
        if (!bodyBuf || bodyBuf.length === 0 || !hasValidImageMagicBytes(bodyBuf, rawContentType)) {
          throw new AppHttpError(
            400,
            'INVALID_IMAGE_CONTENT',
            'Tệp ảnh không hợp lệ hoặc bị hỏng.',
          );
        }

        await fs.mkdir(imagesDir, { recursive: true });
        const fileName = `img-${randomUUID().slice(0, 12)}.${ext}`;
        const targetPath = path.join(imagesDir, fileName);
        await fs.writeFile(targetPath, bodyBuf);

        const host = req.get('host') || 'localhost:4000';
        const protocol = req.protocol || 'http';
        const imageUrl = `${protocol}://${host}/uploads/images/${fileName}`;

        res.status(201).json({ data: { imageUrl, fileName } });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
