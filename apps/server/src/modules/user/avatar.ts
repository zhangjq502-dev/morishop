import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { ensure } from '../../errors';
import { digest } from '../../security';

function avatarPath(userId: string) {
  const directory = resolve(
    process.env.AVATAR_STORAGE_DIR || '.local-data/avatars',
  );
  return { directory, file: join(directory, digest(userId)) };
}

export async function readAvatar(userId: string) {
  try {
    return await readFile(avatarPath(userId).file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

export async function storeAvatar(userId: string, base64: string) {
  const bytes = Buffer.from(base64, 'base64');
  ensure(
    bytes.length <= 96 * 1024 && bytes.toString('base64') === base64,
    400,
    '头像文件无效或超过 96 KB',
  );

  let mimeType: string | undefined;
  if (bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a')
    mimeType = 'image/png';
  else if (bytes.subarray(0, 3).toString('hex') === 'ffd8ff')
    mimeType = 'image/jpeg';
  else if (
    bytes.subarray(0, 4).toString() === 'RIFF' &&
    bytes.subarray(8, 12).toString() === 'WEBP'
  )
    mimeType = 'image/webp';

  ensure(mimeType, 400, '请选择 JPEG、PNG 或 WebP 图片');
  const avatarUrl = `data:${mimeType};base64,${base64}`;
  const { directory, file } = avatarPath(userId);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const temporary = file + '.' + randomUUID();
  try {
    await writeFile(temporary, avatarUrl, { mode: 0o600, flag: 'wx' });
    // 先写临时文件再替换，读取期间仍能得到一张完整的头像。
    await rename(temporary, file);
  } catch (error) {
    await unlink(temporary).catch(() => undefined);
    throw error;
  }
  return avatarUrl;
}
