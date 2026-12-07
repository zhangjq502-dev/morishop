# MoriShop API

Express 5 + Zod + Prisma/MySQL，会话令牌仅保存 SHA-256 摘要，管理员密码使用随机盐 scrypt。订单事务与库存逻辑在 src/modules/order/service.ts。路由和 Zod 输入契约在 src/app.ts，数据库结构与迁移在 prisma。根 README 包含初始化和测试步骤。
