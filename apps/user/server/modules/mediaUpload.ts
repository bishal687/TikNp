import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import type { Request, Response } from 'express';

// RustFS/MinIO-compatible S3 upload for user media (avatars, post videos, etc.)
const s3 = new S3Client({
  endpoint: process.env.STORAGE_ENDPOINT || 'http://localhost:9000',
  region: process.env.STORAGE_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.STORAGE_ACCESS_KEY || 'MINIOADMIN',
    secretAccessKey: process.env.STORAGE_SECRET_KEY || 'MINIOADMIN',
  },
  forcePathStyle: true,
});

const BUCKET = process.env.STORAGE_BUCKET || 'AVYRA';
const PUBLIC_BASE = (process.env.STORAGE_PUBLIC_ENDPOINT || 'http://localhost:9000').replace(/\/$/, '');

const ALLOWED_PREFIX = /^[a-zA-Z0-9/_.-]+$/;

export async function handleMediaUpload(req: Request, res: Response) {
  try {
    const { filename, contentType, dataBase64 } = (req.body ?? {}) as {
      filename?: string; contentType?: string; dataBase64?: string;
    };
    if (!filename || !dataBase64) {
      return res.status(400).json({ error: 'filename and dataBase64 required' });
    }
    const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80);
    const key = `uploads/${Date.now()}_${safeName}`;
    if (!ALLOWED_PREFIX.test(key)) return res.status(400).json({ error: 'invalid_key' });
    const buf = Buffer.from(dataBase64, 'base64');
    if (buf.length > 50 * 1024 * 1024) return res.status(413).json({ error: 'file_too_large_50mb' });
    await s3.send(new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: buf,
      ContentType: contentType || 'application/octet-stream',
    }));
    return res.status(201).json({ ok: true, url: `${PUBLIC_BASE}/${BUCKET}/${key}`, key });
  } catch (err) {
    console.error('[media-upload]', (err as Error).message);
    return res.status(502).json({ error: 'storage_unavailable' });
  }
}

