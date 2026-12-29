import { v4 as uuidv4 } from 'uuid';
import path from 'node:path';
import fs from 'node:fs/promises';
import { FastifyRequest } from 'fastify';

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

export interface UploadResult {
  filename: string;
  filepath: string;
}

export function validateFile(mimetype: string, fileSize: number): string | null {
  if (!ALLOWED_MIME_TYPES.includes(mimetype)) {
    return 'Only JPEG, PNG, and WebP images are allowed';
  }
  if (fileSize > MAX_FILE_SIZE) {
    return 'File size must not exceed 5 MB';
  }
  return null;
}

export function generateFilename(originalName: string): string {
  const ext = path.extname(originalName).toLowerCase();
  return `${uuidv4()}${ext}`;
}

/**
 * Parse a multipart form, saving file fields and collecting text fields.
 * Returns the file upload result (if any) and the collected fields.
 */
export async function parseMultipartForm(
  req: FastifyRequest,
  directory: string
): Promise<{ upload: UploadResult | null; fields: Record<string, any> }> {
  const fields: Record<string, any> = {};
  let upload: UploadResult | null = null;

  try {
    const parts = req.parts();
    for await (const part of parts) {
      if (part.type === 'file') {
        const error = validateFile(part.mimetype, 0);
        if (error) throw new Error(error);

        const filename = generateFilename(part.filename);
        const uploadsPath = process.env.UPLOADS_PATH || './uploads';
        const filepath = path.join(uploadsPath, directory, filename);

        const chunks: Buffer[] = [];
        for await (const chunk of part.file) {
          chunks.push(chunk);
        }
        const buffer = Buffer.concat(chunks);

        const sizeError = validateFile(part.mimetype, buffer.length);
        if (sizeError) throw new Error(sizeError);

        await fs.mkdir(path.dirname(filepath), { recursive: true });
        await fs.writeFile(filepath, buffer);

        upload = { filename, filepath: `/${directory}/${filename}` };
      } else {
        // Text field
        let value: any = part.value;
        if (value === 'true') value = true;
        else if (value === 'false') value = false;
        else if (value === 'null') value = null;
        else if (!isNaN(Number(value)) && value !== '') value = Number(value);
        fields[part.fieldname] = value;
      }
    }
  } catch (err) {
    // If the request is not multipart, parts() will throw — that's expected
    return { upload: null, fields: {} };
  }

  return { upload, fields };
}

/**
 * Simple single-file upload handler for multipart forms with only one file.
 */
export async function saveUpload(
  req: FastifyRequest,
  directory: string
): Promise<UploadResult | null> {
  try {
    const data = await req.file();
    if (!data) return null;

    const error = validateFile(data.mimetype, 0);
    if (error) throw new Error(error);

    const filename = generateFilename(data.filename);
    const uploadsPath = process.env.UPLOADS_PATH || './uploads';
    const filepath = path.join(uploadsPath, directory, filename);

    const chunks: Buffer[] = [];
    for await (const chunk of data.file) {
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);

    const sizeError = validateFile(data.mimetype, buffer.length);
    if (sizeError) throw new Error(sizeError);

    await fs.mkdir(path.dirname(filepath), { recursive: true });
    await fs.writeFile(filepath, buffer);

    return { filename, filepath: `/${directory}/${filename}` };
  } catch {
    return null;
  }
}
