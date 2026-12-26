import { AppError } from '../utils/errors.js';
import { createReadStream } from 'node:fs';
import { copyFile, mkdir, rename, unlink } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import type { Response } from 'express';
import type { Env } from '../config/env.js';

/** Where uploaded files live: a folder on this server, or S3-compatible storage (SeaweedFS, R2, S3). */
export type Storage = {
  /** Moves a finished upload (a temporary file) into storage under `key`. */
  put(key: string, tempPath: string, mime: string, size: number): Promise<void>;
  /** Answers a request for the file: sends it from the folder (with range support for video), or redirects to S3. */
  serve(res: Response, key: string, file: { mime: string; filename: string; inline: boolean }): Promise<void>;
};

const disposition = (filename: string, inline: boolean) =>
  `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(filename)}`;

export function createStorage(media: Env['media']): Storage {
  if (media.s3) return createS3Storage(media.s3);
  const root = resolve(media.dir);
  const pathOf = (key: string) => resolve(root, key);
  return {
    async put(key, tempPath) {
      const to = pathOf(key);
      await mkdir(dirname(to), { recursive: true });
      try {
        await rename(tempPath, to);
      } catch {
        await copyFile(tempPath, to); // the temp folder can be on another disk
        await unlink(tempPath);
      }
    },
    serve(res, key, f) {
      return new Promise((done, fail) => {
        res.setHeader('Content-Disposition', disposition(f.filename, f.inline));
        res.sendFile(pathOf(key), { headers: { 'Content-Type': f.mime }, maxAge: '30d', immutable: true }, (err) => {
          // a record whose file has gone missing from the folder is a plain 404, not a server error
          if (err && !res.headersSent) fail((err as { status?: number }).status === 404 ? new AppError(404, 'not_found', 'That file is missing.') : err);
          else done();
        });
      });
    },
  };
}

function createS3Storage(s3: NonNullable<Env['media']['s3']>): Storage {
  // loaded only when S3 is configured, so the folder setup never pays for the SDK
  const sdk = Promise.all([import('@aws-sdk/client-s3'), import('@aws-sdk/s3-request-presigner')]).then(([c, p]) => ({
    ...c, getSignedUrl: p.getSignedUrl,
    client: new c.S3Client({ endpoint: s3.endpoint, region: s3.region, forcePathStyle: Boolean(s3.endpoint), credentials: { accessKeyId: s3.accessKey, secretAccessKey: s3.secretKey } }),
  }), (cause: unknown) => {
    // stops the server at start with a plain message instead of a module-resolution stack trace
    throw new Error('S3_BUCKET is set, but the S3 packages are not installed. Run "npm run setup" in the project folder, then start again.', { cause });
  });
  return {
    async put(key, tempPath, mime, size) {
      const { client, PutObjectCommand } = await sdk;
      try {
        await client.send(new PutObjectCommand({ Bucket: s3.bucket, Key: key, Body: createReadStream(tempPath), ContentType: mime, ContentLength: size }));
      } finally {
        await unlink(tempPath).catch(() => undefined);
      }
    },
    async serve(res, key, f) {
      const { client, GetObjectCommand, getSignedUrl } = await sdk;
      const url = await getSignedUrl(client, new GetObjectCommand({
        Bucket: s3.bucket, Key: key, ResponseContentType: f.mime, ResponseContentDisposition: disposition(f.filename, f.inline),
      }), { expiresIn: 3600 });
      res.redirect(302, url);
    },
  };
}
