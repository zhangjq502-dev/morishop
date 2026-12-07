import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
// 应用各模块共用同一个 Prisma 客户端。dotenv 先读启动目录的本地配置，DATABASE_URL 在 Prisma 执行数据库操作时使用。
export const db = new PrismaClient();
