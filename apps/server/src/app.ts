import express, {
  type Request,
  type Response,
  type NextFunction,
} from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { db } from './db';
import { ensure, HttpError } from './errors';
import { token, digest, verifyPassword } from './security';
import { readAvatar, storeAvatar } from './modules/user/avatar';
import {
  quote,
  createOrder,
  closeOrder,
  pay,
  expireOrders,
  orderInclude,
  transaction,
} from './modules/order/service';
const id = z.string().min(1).max(100);
const quantity = z.number().int().min(1).max(99);
const checkout = z
  .object({
    addressId: id,
    items: z
      .array(z.object({ skuId: id, quantity }))
      .min(1)
      .max(50),
    couponId: id.optional(),
  })
  .strict();
const addressSchema = z.object({
  receiver: z.string().min(1).max(30),
  phone: z.string().regex(/^1\d{10}$/),
  region: z.string().min(2).max(100),
  detail: z.string().min(2).max(200),
  isDefault: z.boolean().default(false),
});
const categorySchema = z.object({
  name: z.string().min(1).max(50),
  sort: z.number().int().default(0),
  status: z.boolean().default(true),
});
const skuSchema = z.object({
  id: id.optional(),
  skuCode: id,
  image: z
    .string()
    .trim()
    .max(500)
    .transform((value) => value || null)
    .nullable()
    .optional(),
  specs: z.record(z.string().min(1)),
  priceCents: z.number().int().min(1).max(100000000),
  stock: z.number().int().min(0).max(1000000),
});
const productSchema = z.object({
  name: z.string().min(1).max(100),
  categoryId: id,
  tagline: z.string().max(100),
  description: z.string().max(10000),
  image: z.string().max(500),
  status: z.boolean(),
  skus: z.array(skuSchema).min(1).max(50),
});
const couponSchema = z
  .object({
    name: z.string().min(1).max(60),
    thresholdCents: z.number().int().nonnegative().max(100000000),
    valueCents: z.number().int().positive().max(100000000),
    validFrom: z.string().datetime(),
    validTo: z.string().datetime(),
    totalQuantity: z.number().int().positive().max(1000000),
  })
  .refine((v) => v.validFrom < v.validTo, '有效期错误');
const bannerSchema = z.object({
  title: z.string().max(100),
  image: z.string().max(500),
  link: z.string().max(200),
  sort: z.number().int(),
  status: z.boolean(),
});
// 每页从数据库多读一条来判断是否还有下一页。带游标时跳过游标对应行，避免它重复出现在新的一页。
function page(req: Request) {
  const parsed = z
    .object({
      cursor: id.optional(),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    })
    .parse(req.query);
  return {
    take: parsed.limit + 1,
    ...(parsed.cursor ? { cursor: { id: parsed.cursor }, skip: 1 } : {}),
  };
}
function list<T extends { id: string }>(rows: T[], limit: number) {
  return {
    items: rows.slice(0, limit),
    nextCursor: rows.length > limit ? rows[limit - 1].id : null,
  };
}
// 把 SKU 的最低价格作为返回给商品卡片的起价。具体购买价格仍由服务端根据下单所选 SKU 查询。
function productDto<T extends { skus: { priceCents: bigint }[] }>(p: T) {
  return {
    ...p,
    priceCents: Number(
      p.skus.reduce(
        (a, s) => (s.priceCents < a ? s.priceCents : a),
        p.skus[0]?.priceCents || 0n,
      ),
    ),
  };
}
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('json replacer', (_k: string, v: unknown) =>
    typeof v === 'bigint' ? Number(v) : v,
  );
  app.use(express.json({ limit: '256kb' }));
  app.use((req, _res, next) => {
    if (
      req.method === 'POST' &&
      req.headers['x-http-method-override'] === 'PATCH'
    )
      req.method = 'PATCH';
    next();
  });
  app.use((req, res, next) => {
    res.locals.requestId = randomUUID();
    res.setHeader('X-Request-Id', res.locals.requestId);
    const origin = process.env.ADMIN_ORIGIN || 'http://localhost:5173';
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, Idempotency-Key, X-HTTP-Method-Override',
    );
    res.setHeader(
      'Access-Control-Allow-Methods',
      'GET, POST, PATCH, DELETE, OPTIONS',
    );
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });
  const ok = (res: Response, data: unknown) =>
    res.json({ code: 0, message: 'ok', data, requestId: res.locals.requestId });
  const mockEnabled = () =>
    process.env.NODE_ENV !== 'production' && process.env.ENABLE_MOCK === 'true';
  // 先校验 Token 对应的会话及有效期，再把身份放到 res.locals 供后续角色中间件和接口查询使用。
  const auth = async (req: Request, res: Response, next: NextFunction) => {
    const raw = req.headers.authorization?.replace(/^Bearer /, '');
    ensure(raw, 401, '请先登录');
    const session = await db.session.findUnique({
      where: { id: digest(raw) },
      include: { user: { select: { openid: true } } },
    });
    ensure(session && session.expiresAt > new Date(), 401, '登录已过期');
    ensure(
      !session.user?.openid.startsWith('mock:'),
      401,
      '请使用微信重新登录',
    );
    res.locals.userId = session.userId;
    res.locals.adminId = session.adminId;
    next();
  };
  const user = (req: Request, res: Response, next: NextFunction) => {
    ensure(res.locals.userId, 403, '需要用户身份');
    next();
  };
  const admin = (req: Request, res: Response, next: NextFunction) => {
    ensure(res.locals.adminId, 403, '需要管理员身份');
    next();
  };
  // 客户端持有原始随机 Token，数据库会话的主键保存 Token 的摘要。后续请求对传来的 Token 计算同样的摘要来查会话。
  const session = async (userId: string | null, adminId: string | null) => {
    const raw = token();
    await db.session.create({
      data: {
        id: digest(raw),
        userId,
        adminId,
        expiresAt: new Date(Date.now() + 86400000),
      },
    });
    return raw;
  };
  const attempts = new Map<string, { count: number; until: number }>();
  app.use('/api/v1/auth', (req, _res, next) => {
    const key = req.ip || 'unknown';
    const now = Date.now();
    let a = attempts.get(key);
    if (!a || a.until < now) {
      a = { count: 0, until: now + 60000 };
      attempts.set(key, a);
    }
    ensure(++a.count <= 30, 429, '登录请求过于频繁');
    next();
  });
  app.get('/api/v1/health', (_req, res) => ok(res, { status: 'ok' }));
  // 正式流程在服务端用微信 code 换取 openid，再把微信身份映射到应用用户并签发自己的会话。
  app.post('/api/v1/auth/wechat/login', async (req, res) => {
    const { code } = z
      .object({ code: z.string().min(1).max(200) })
      .strict()
      .parse(req.body);
    const appId = process.env.WECHAT_APPID?.trim();
    const secret = process.env.WECHAT_SECRET?.trim();
    ensure(
      appId &&
        /^wx[0-9a-f]{16}$/i.test(appId) &&
        secret &&
        !secret.startsWith('REPLACE_'),
      503,
      '微信登录尚未配置，请检查服务端的小程序 AppID 和 AppSecret',
    );
    const url = new URL('https://api.weixin.qq.com/sns/jscode2session');
    url.search = new URLSearchParams({
      appid: appId,
      secret,
      js_code: code,
      grant_type: 'authorization_code',
    }).toString();

    let result: unknown;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error('WeChat service response failed');
      result = await response.json();
    } catch {
      // 避免把包含 AppSecret 的上游请求地址带到错误响应或日志。
      throw new HttpError(502, '微信登录服务暂时不可用，请稍后重试');
    }
    const data = z.object({ openid: z.string().min(1) }).safeParse(result);
    ensure(data.success, 401, '微信登录凭证无效，请核对小程序 AppID 后重试');
    const { openid } = data.data;
    const u = await db.user.upsert({
      where: { openid },
      create: { openid },
      update: {},
    });
    const avatarUrl = await readAvatar(u.id);
    ok(res, {
      token: await session(u.id, null),
      user: { id: u.id, nickname: u.nickname, avatarUrl },
    });
  });
  app.post('/api/v1/auth/admin/login', async (req, res) => {
    const v = z
      .object({ username: z.string().max(60), password: z.string().max(200) })
      .parse(req.body);
    const a = await db.admin.findUnique({ where: { username: v.username } });
    ensure(
      a && verifyPassword(v.password, a.passwordHash),
      401,
      '账号或密码错误',
    );
    ok(res, { token: await session(null, a.id) });
  });
  app.post('/api/v1/auth/logout', auth, async (req, res) => {
    await db.session.deleteMany({
      where: { id: digest(req.headers.authorization!.replace(/^Bearer /, '')) },
    });
    ok(res, null);
  });
  app.get('/api/v1/categories', async (_req, res) =>
    ok(
      res,
      await db.category.findMany({
        where: { status: true },
        orderBy: { sort: 'asc' },
      }),
    ),
  );
  app.get('/api/v1/banners', async (_req, res) =>
    ok(
      res,
      await db.banner.findMany({
        where: { status: true },
        orderBy: { sort: 'asc' },
      }),
    ),
  );
  // 首页首屏聚合：小程序只发一次请求，减少弱网下的串行等待
  app.get('/api/v1/home', async (req, res) => {
    const pg = page(req);
    const [categories, banners, rows] = await Promise.all([
      db.category.findMany({
        where: { status: true },
        orderBy: { sort: 'asc' },
        select: { id: true, name: true },
      }),
      db.banner.findMany({
        where: { status: true },
        orderBy: { sort: 'asc' },
        take: 5,
        select: { id: true, title: true, image: true, link: true },
      }),
      db.product.findMany({
        ...pg,
        where: { status: true },
        include: { skus: true },
        orderBy: { id: 'asc' },
      }),
    ]);
    ok(res, {
      categories,
      banners,
      products: list(rows.map(productDto), pg.take - 1),
    });
  });
  app.get('/api/v1/products', async (req, res) => {
    const q = z
      .object({
        keyword: z.string().max(100).optional(),
        categoryId: id.optional(),
        sort: z.enum(['default', 'priceAsc', 'priceDesc']).default('default'),
      })
      .parse(req.query);
    const pg = page(req);
    const rows = await db.product.findMany({
      ...pg,
      where: {
        status: true,
        ...(q.keyword ? { name: { contains: q.keyword } } : {}),
        ...(q.categoryId ? { categoryId: q.categoryId } : {}),
      },
      include: { skus: true },
      orderBy:
        q.sort === 'default'
          ? { id: 'asc' }
          : [
              { priceCents: q.sort === 'priceAsc' ? 'asc' : 'desc' },
              { id: 'asc' },
            ],
    });
    ok(res, list(rows.map(productDto), pg.take - 1));
  });
  app.get('/api/v1/products/:id', async (req, res) => {
    const p = await db.product.findFirst({
      where: { id: String(req.params.id), status: true },
      include: { skus: true },
    });
    ensure(p, 404, '商品不存在');
    ok(res, productDto(p));
  });
  // 后续 /admin 请求必须通过会话和管理员角色两层检查。前台的公开商品接口放在鉴权边界之前。
  app.use('/api/v1/admin', auth, admin);
  app.get('/api/v1/admin/dashboard', async (_req, res) => {
    const [users, products, orders, pendingShipment] = await Promise.all([
      db.user.count(),
      db.product.count(),
      db.order.count(),
      db.order.count({ where: { status: 'PENDING_SHIPMENT' } }),
    ]);
    ok(res, { users, products, orders, pendingShipment });
  });
  app.get('/api/v1/admin/products', async (req, res) => {
    const pg = page(req);
    ok(
      res,
      list(
        (
          await db.product.findMany({
            ...pg,
            include: { skus: true },
            orderBy: { id: 'asc' },
          })
        ).map(productDto),
        pg.take - 1,
      ),
    );
  });
  app.post('/api/v1/admin/products', async (req, res) => {
    const v = productSchema.parse(req.body);
    const { skus, ...data } = v;
    ok(
      res,
      await db.product.create({
        data: {
          ...data,
          priceCents: Math.min(...skus.map((s) => s.priceCents)),
          skus: {
            create: skus.map((s) => ({
              skuCode: s.skuCode,
              image: s.image,
              specs: s.specs,
              stock: s.stock,
              priceCents: BigInt(s.priceCents),
            })),
          },
        },
        include: { skus: true },
      }),
    );
  });
  app.patch('/api/v1/admin/products/:id', async (req, res) => {
    const v = productSchema.parse(req.body);
    const productId = String(req.params.id);
    ok(
      res,
      await transaction(async (tx) => {
        const { skus, ...data } = v;
        const previous = await tx.sku.findMany({ where: { productId } });
        ensure(
          previous.every((s) => skus.some((n) => n.id === s.id)),
          400,
          '已有SKU不能删除，请将库存设为0',
        );
        await tx.product.update({
          where: { id: productId },
          data: {
            ...data,
            priceCents: Math.min(...skus.map((s) => s.priceCents)),
          },
        });
        for (const s of skus) {
          const { id: skuId, ...values } = s;
          if (skuId) {
            ensure(
              previous.some((p) => p.id === skuId),
              400,
              'SKU不属于该商品',
            );
            await tx.sku.update({
              where: { id: skuId },
              data: {
                ...values,
                priceCents: BigInt(values.priceCents),
                version: { increment: 1 },
              },
            });
          } else
            await tx.sku.create({
              data: {
                ...values,
                productId,
                priceCents: BigInt(values.priceCents),
              },
            });
        }
        return tx.product.findUnique({
          where: { id: productId },
          include: { skus: true },
        });
      }),
    );
  });
  app.delete('/api/v1/admin/products/:id', async (req, res) =>
    ok(
      res,
      await db.product.update({
        where: { id: String(req.params.id) },
        data: { status: false },
      }),
    ),
  );
  app.get('/api/v1/admin/categories', async (_req, res) =>
    ok(res, await db.category.findMany({ orderBy: { sort: 'asc' } })),
  );
  app.post('/api/v1/admin/categories', async (req, res) =>
    ok(res, await db.category.create({ data: categorySchema.parse(req.body) })),
  );
  app.patch('/api/v1/admin/categories/:id', async (req, res) =>
    ok(
      res,
      await db.category.update({
        where: { id: String(req.params.id) },
        data: categorySchema.parse(req.body),
      }),
    ),
  );
  app.delete('/api/v1/admin/categories/:id', async (req, res) => {
    const categoryId = String(req.params.id);
    ensure(
      (await db.product.count({ where: { categoryId } })) === 0,
      409,
      '分类仍有商品',
    );
    ok(res, await db.category.delete({ where: { id: categoryId } }));
  });
  app.get('/api/v1/admin/orders', async (req, res) => {
    await expireOrders();
    const q = z
      .object({
        status: z
          .enum([
            'PENDING_PAYMENT',
            'PENDING_SHIPMENT',
            'SHIPPED',
            'COMPLETED',
            'CANCELED',
            'CLOSED',
            'REFUNDED',
          ])
          .optional(),
      })
      .parse(req.query);
    const pg = page(req);
    ok(
      res,
      list(
        await db.order.findMany({
          ...pg,
          ...(q.status ? { where: { status: q.status } } : {}),
          include: orderInclude,
          orderBy: { id: 'asc' },
        }),
        pg.take - 1,
      ),
    );
  });
  app.get('/api/v1/admin/orders/:id', async (req, res) => {
    const o = await db.order.findUnique({
      where: { id: String(req.params.id) },
      include: orderInclude,
    });
    ensure(o, 404, '订单不存在');
    ok(res, o);
  });
  // 条件更新只允许发货前状态且没有待处理售后的订单发货。物流信息和状态变更在同一事务写入。
  app.post('/api/v1/admin/orders/:id/ship', async (req, res) => {
    const data = z
      .object({
        carrier: z.string().min(1).max(50),
        trackingNo: z.string().min(1).max(100),
      })
      .parse(req.body);
    const orderId = String(req.params.id);
    ok(
      res,
      await transaction(async (tx) => {
        const changed = await tx.order.updateMany({
          where: {
            id: orderId,
            status: 'PENDING_SHIPMENT',
            OR: [
              { refund: { is: null } },
              { refund: { is: { status: 'REJECTED' } } },
            ],
          },
          data: { status: 'SHIPPED' },
        });
        ensure(changed.count === 1, 409, '订单不可发货或有售后申请');
        return tx.shipment.create({ data: { ...data, orderId } });
      }),
    );
  });
  app.get('/api/v1/admin/refunds', async (req, res) => {
    const pg = page(req);
    ok(
      res,
      list(
        await db.refund.findMany({
          ...pg,
          include: { order: true },
          orderBy: { id: 'asc' },
        }),
        pg.take - 1,
      ),
    );
  });
  // 用待审核状态作为更新条件。审批通过时同步更新支付和订单记录，已付款但未发货的商品可以在此分支回库。
  app.post('/api/v1/admin/refunds/:id/review', async (req, res) => {
    const v = z.object({ approved: z.boolean() }).parse(req.body);
    ok(
      res,
      await transaction(async (tx) => {
        const refund = await tx.refund.findUnique({
          where: { id: String(req.params.id) },
          include: { order: true },
        });
        ensure(refund, 404, '售后不存在');
        if (refund.status !== 'PENDING') return refund;
        const changed = await tx.refund.updateMany({
          where: { id: refund.id, status: 'PENDING' },
          data: { status: v.approved ? 'REFUNDED' : 'REJECTED' },
        });
        ensure(changed.count === 1, 409, '售后状态变化');
        if (v.approved) {
          await tx.payment.update({
            where: { orderId: refund.orderId },
            data: { status: 'REFUNDED' },
          });
          await tx.order.update({
            where: { id: refund.orderId },
            data: { status: 'REFUNDED' },
          });
          if (refund.order.status === 'PENDING_SHIPMENT') {
            const items = await tx.orderItem.findMany({
              where: { orderId: refund.orderId },
            });
            for (const item of items)
              await tx.sku.update({
                where: { id: item.skuId },
                data: {
                  stock: { increment: item.quantity },
                  version: { increment: 1 },
                },
              });
          }
        }
        return tx.refund.findUnique({ where: { id: refund.id } });
      }),
    );
  });
  app.get('/api/v1/admin/coupons', async (_req, res) =>
    ok(res, await db.coupon.findMany()),
  );
  app.post('/api/v1/admin/coupons', async (req, res) => {
    const v = couponSchema.parse(req.body);
    ok(
      res,
      await db.coupon.create({
        data: {
          ...v,
          validFrom: new Date(v.validFrom),
          validTo: new Date(v.validTo),
        },
      }),
    );
  });
  app.patch('/api/v1/admin/coupons/:id', async (req, res) => {
    const v = couponSchema.parse(req.body);
    const old = await db.coupon.findUnique({
      where: { id: String(req.params.id) },
    });
    ensure(old && old.claimed === 0, 409, '已领取优惠券不能修改');
    ok(
      res,
      await db.coupon.update({
        where: { id: old.id },
        data: {
          ...v,
          validFrom: new Date(v.validFrom),
          validTo: new Date(v.validTo),
        },
      }),
    );
  });
  app.get('/api/v1/admin/users', async (req, res) => {
    const pg = page(req);
    ok(
      res,
      list(
        await db.user.findMany({
          ...pg,
          select: { id: true, nickname: true, createdAt: true },
          orderBy: { id: 'asc' },
        }),
        pg.take - 1,
      ),
    );
  });
  app.get('/api/v1/admin/banners', async (_req, res) =>
    ok(res, await db.banner.findMany({ orderBy: { sort: 'asc' } })),
  );
  app.post('/api/v1/admin/banners', async (req, res) =>
    ok(res, await db.banner.create({ data: bannerSchema.parse(req.body) })),
  );
  app.patch('/api/v1/admin/banners/:id', async (req, res) =>
    ok(
      res,
      await db.banner.update({
        where: { id: String(req.params.id) },
        data: bannerSchema.parse(req.body),
      }),
    ),
  );
  app.delete('/api/v1/admin/banners/:id', async (req, res) =>
    ok(res, await db.banner.delete({ where: { id: String(req.params.id) } })),
  );
  // 下面的前台业务接口要求用户会话。查询地址、购物车、订单等记录时继续按 res.locals.userId 限定归属。
  app.use('/api/v1', auth, user);
  app.get('/api/v1/me', async (_req, res) => {
    const u = await db.user.findUnique({
      where: { id: res.locals.userId },
      select: { id: true, nickname: true, createdAt: true },
    });
    ensure(u, 404, '用户不存在');
    ok(res, { ...u, avatarUrl: await readAvatar(u.id) });
  });
  app.patch('/api/v1/me', async (req, res) => {
    const { nickname } = z
      .object({
        nickname: z
          .string()
          .trim()
          .min(1, '请输入昵称')
          .max(30, '昵称最多 30 个字'),
      })
      .strict()
      .parse(req.body);
    const profile = await db.user.update({
      where: { id: res.locals.userId },
      data: { nickname },
      select: { nickname: true },
    });
    ok(res, profile);
  });
  app.patch('/api/v1/me/avatar', async (req, res) => {
    const { base64 } = z
      .object({
        base64: z
          .string()
          .min(1)
          .max(128 * 1024),
      })
      .strict()
      .parse(req.body);
    const avatarUrl = await storeAvatar(res.locals.userId, base64);
    ok(res, { avatarUrl });
  });
  app.get('/api/v1/addresses', async (_req, res) =>
    ok(
      res,
      await db.address.findMany({
        where: { userId: res.locals.userId },
        orderBy: { isDefault: 'desc' },
      }),
    ),
  );
  app.post('/api/v1/addresses', async (req, res) => {
    const v = addressSchema.parse(req.body);
    ok(
      res,
      await transaction(async (tx) => {
        if (v.isDefault)
          await tx.address.updateMany({
            where: { userId: res.locals.userId },
            data: { isDefault: false },
          });
        return tx.address.create({ data: { ...v, userId: res.locals.userId } });
      }),
    );
  });
  app.patch('/api/v1/addresses/:id', async (req, res) => {
    const v = addressSchema.parse(req.body);
    ok(
      res,
      await transaction(async (tx) => {
        const old = await tx.address.findFirst({
          where: { id: String(req.params.id), userId: res.locals.userId },
        });
        ensure(old, 404, '地址不存在');
        if (v.isDefault)
          await tx.address.updateMany({
            where: { userId: res.locals.userId },
            data: { isDefault: false },
          });
        return tx.address.update({ where: { id: old.id }, data: v });
      }),
    );
  });
  app.delete('/api/v1/addresses/:id', async (req, res) =>
    ok(
      res,
      await db.address.deleteMany({
        where: { id: String(req.params.id), userId: res.locals.userId },
      }),
    ),
  );
  app.get('/api/v1/cart', async (_req, res) =>
    ok(
      res,
      await db.cart.findMany({
        where: { userId: res.locals.userId },
        include: { sku: { include: { product: true } } },
      }),
    ),
  );
  // 同一用户的相同 SKU 合并为一行，校验的是已有数量加新增数量。购物车阶段只校验当前库存，下单时才预留。
  app.post('/api/v1/cart/items', async (req, res) => {
    const v = z.object({ skuId: id, quantity }).parse(req.body);
    ok(
      res,
      await transaction(async (tx) => {
        const s = await tx.sku.findUnique({
          where: { id: v.skuId },
          include: { product: true },
        });
        ensure(s && s.product.status, 404, '商品已下架');
        const old = await tx.cart.findUnique({
          where: { userId_skuId: { userId: res.locals.userId, skuId: s.id } },
        });
        const count = (old?.quantity || 0) + v.quantity;
        ensure(count <= 99 && count <= s.stock, 409, '库存不足或超过限购数量');
        return tx.cart.upsert({
          where: { userId_skuId: { userId: res.locals.userId, skuId: s.id } },
          create: { userId: res.locals.userId, ...v },
          update: { quantity: count },
        });
      }),
    );
  });
  app.patch('/api/v1/cart/items/:id', async (req, res) => {
    const v = z.object({ quantity }).parse(req.body);
    const c = await db.cart.findFirst({
      where: { id: String(req.params.id), userId: res.locals.userId },
      include: { sku: { include: { product: true } } },
    });
    ensure(c, 404, '购物车条目不存在');
    ensure(
      c.sku.product.status && v.quantity <= c.sku.stock,
      409,
      '商品下架或库存不足',
    );
    ok(res, await db.cart.update({ where: { id: c.id }, data: v }));
  });
  app.delete('/api/v1/cart/items/:id', async (req, res) =>
    ok(
      res,
      await db.cart.deleteMany({
        where: { id: String(req.params.id), userId: res.locals.userId },
      }),
    ),
  );
  app.get('/api/v1/coupons/available', async (_req, res) =>
    ok(
      res,
      await db.coupon.findMany({
        where: { validFrom: { lte: new Date() }, validTo: { gte: new Date() } },
      }),
    ),
  );
  app.get('/api/v1/coupons/mine', async (_req, res) =>
    ok(
      res,
      await db.userCoupon.findMany({
        where: { userId: res.locals.userId },
        include: { coupon: true },
      }),
    ),
  );
  // 先查用户是否领过这张券，再通过条件更新扣减可领名额。领取记录与名额消耗在同一事务提交。
  app.post('/api/v1/coupons/:id/claim', async (req, res) =>
    ok(
      res,
      await transaction(async (tx) => {
        const couponId = String(req.params.id);
        const existing = await tx.userCoupon.findUnique({
          where: { userId_couponId: { userId: res.locals.userId, couponId } },
        });
        if (existing) return existing;
        const c = await tx.coupon.findUnique({ where: { id: couponId } });
        ensure(
          c && c.validFrom <= new Date() && c.validTo >= new Date(),
          409,
          '优惠券不在有效期',
        );
        const changed = await tx.coupon.updateMany({
          where: { id: c.id, claimed: { lt: c.totalQuantity } },
          data: { claimed: { increment: 1 } },
        });
        ensure(changed.count === 1, 409, '优惠券已领完');
        return tx.userCoupon.create({
          data: { userId: res.locals.userId, couponId },
        });
      }),
    ),
  );
  // 用当前价格、库存和优惠条件重新计算费用。报价接口只读，最终下单还会再次执行同一套校验。
  app.post('/api/v1/orders/preview', async (req, res) => {
    const q = await transaction((tx) =>
      quote(tx, res.locals.userId, checkout.parse(req.body)),
    );
    ok(res, {
      goodsAmountCents: q.goodsAmountCents,
      discountCents: q.discountCents,
      shippingCents: q.shippingCents,
      payableCents: q.payableCents,
      items: q.lines.map(({ sku, quantity }) => ({
        skuId: sku.id,
        productName: sku.product.name,
        image: sku.image || sku.product.image,
        skuSnapshot: sku.specs,
        priceCents: sku.priceCents,
        quantity,
      })),
    });
  });
  app.post('/api/v1/orders', async (req, res) => {
    const key = z
      .string()
      .min(8)
      .max(100)
      .parse(req.headers['idempotency-key']);
    ok(
      res,
      await createOrder(res.locals.userId, checkout.parse(req.body), key),
    );
  });
  app.get('/api/v1/orders', async (req, res) => {
    await expireOrders();
    const pg = page(req);
    const status = z
      .enum([
        'PENDING_PAYMENT',
        'PENDING_SHIPMENT',
        'SHIPPED',
        'COMPLETED',
        'CANCELED',
        'CLOSED',
        'REFUNDED',
      ])
      .optional()
      .parse(req.query.status);
    ok(
      res,
      list(
        await db.order.findMany({
          ...pg,
          where: { userId: res.locals.userId, ...(status ? { status } : {}) },
          include: orderInclude,
          orderBy: { id: 'asc' },
        }),
        pg.take - 1,
      ),
    );
  });
  app.get('/api/v1/orders/:id', async (req, res) => {
    await expireOrders();
    const o = await db.order.findFirst({
      where: { id: String(req.params.id), userId: res.locals.userId },
      include: orderInclude,
    });
    ensure(o, 404, '订单不存在');
    ok(res, o);
  });
  app.get('/api/v1/orders/:id/payment-status', async (req, res) => {
    await expireOrders();
    const o = await db.order.findFirst({
      where: { id: String(req.params.id), userId: res.locals.userId },
      include: { payment: true },
    });
    ensure(o, 404, '订单不存在');
    ok(res, { orderStatus: o.status, paymentStatus: o.payment?.status });
  });
  app.post('/api/v1/orders/:id/cancel', async (req, res) =>
    ok(
      res,
      await closeOrder(String(req.params.id), res.locals.userId, 'CANCELED'),
    ),
  );
  app.post('/api/v1/orders/:id/receive', async (req, res) => {
    const changed = await db.order.updateMany({
      where: {
        id: String(req.params.id),
        userId: res.locals.userId,
        status: 'SHIPPED',
      },
      data: { status: 'COMPLETED' },
    });
    ensure(changed.count === 1, 409, '当前订单不可收货');
    ok(res, null);
  });
  // 模拟失败或取消时校验订单归属并返回本次模拟结果。只有成功分支才会更新支付、库存预留与优惠券状态。
  app.post('/api/v1/payments/mock/confirm', async (req, res) => {
    ensure(mockEnabled(), 403, '当前环境禁止模拟支付');
    const v = z
      .object({
        orderId: id,
        result: z.enum(['success', 'failure', 'cancel']).default('success'),
      })
      .parse(req.body);
    if (v.result !== 'success') {
      const o = await db.order.findFirst({
        where: { id: v.orderId, userId: res.locals.userId },
      });
      ensure(o, 404, '订单不存在');
      ok(res, { result: v.result });
      return;
    }
    ok(res, await pay(res.locals.userId, v.orderId));
  });
  app.post('/api/v1/payments/wechat/prepare', () => {
    throw new HttpError(501, 'MVP 不支持真实微信收款');
  });
  app.post('/api/v1/refunds', async (req, res) => {
    const v = z
      .object({ orderId: id, reason: z.string().min(2).max(500) })
      .parse(req.body);
    ok(
      res,
      await transaction(async (tx) => {
        const o = await tx.order.findFirst({
          where: { id: v.orderId, userId: res.locals.userId },
          include: { payment: true, refund: true },
        });
        ensure(o, 404, '订单不存在');
        ensure(
          o.payment?.status === 'PAID' &&
            ['PENDING_SHIPMENT', 'SHIPPED', 'COMPLETED'].includes(o.status),
          409,
          '订单无法申请售后',
        );
        if (o.refund) return o.refund;
        return tx.refund.create({
          data: { ...v, amountCents: o.payableCents },
        });
      }),
    );
  });
  app.get('/api/v1/refunds/:id', async (req, res) => {
    const r = await db.refund.findFirst({
      where: {
        id: String(req.params.id),
        order: { userId: res.locals.userId },
      },
    });
    ensure(r, 404, '售后不存在');
    ok(res, r);
  });
  app.use((_req, _res, next) => next(new HttpError(404, '接口不存在')));
  app.use(
    (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
      void _next;
      let status = 500,
        message = '服务暂时不可用';
      if (error instanceof HttpError) {
        status = error.status;
        message = error.message;
      } else if (error instanceof z.ZodError) {
        status = 400;
        message = error.issues.map((i) => i.message).join('；');
      } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          status = 409;
          message = '记录已存在';
        } else if (error.code === 'P2025') {
          status = 404;
          message = '记录不存在';
        } else if (error.code === 'P2003') {
          status = 409;
          message = '关联记录不存在或被引用';
        }
      }
      if (status === 500) console.error(res.locals.requestId, error);
      res.status(status).json({
        code: status,
        message,
        data: null,
        requestId: res.locals.requestId,
      });
    },
  );
  return app;
}
