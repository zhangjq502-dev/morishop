import { beforeAll, afterAll, describe, it, expect, vi } from 'vitest';
import supertest from 'supertest';
import { createApp } from '../src/app';
import { db } from '../src/db';
import { digest, hashPassword } from '../src/security';
import { expireOrders } from '../src/modules/order/service';
import { formatPrice, matchSku } from '@morishop/shared';
// 套件会清空测试数据再构造新场景，只允许使用专门的 morishop_test 数据库。
if (!process.env.DATABASE_URL?.includes('morishop_test'))
  throw new Error('测试仅允许 morishop_test 数据库');
process.env.ENABLE_MOCK = 'true';
process.env.NODE_ENV = 'test';
process.env.WECHAT_APPID = 'wx0000000000000000';
process.env.WECHAT_SECRET = 'test-wechat-secret-only';
const api = supertest(createApp());
let userToken = '',
  otherToken = '',
  adminToken = '',
  addressId = '',
  skuId = '';
const bearer = (token: string) => ({ Authorization: 'Bearer ' + token });
let serial = 0;
async function order(
  quantity = 1,
  key = 'test-key-' + ++serial,
  couponId?: string,
) {
  return api
    .post('/api/v1/orders')
    .set({ ...bearer(userToken), 'Idempotency-Key': key })
    .send({
      addressId,
      items: [{ skuId, quantity }],
      ...(couponId ? { couponId } : {}),
    });
}
// 在测试里替换微信的上游响应，应用仍走真实的 code 换用户会话流程。
async function loginViaWechat(code: string) {
  const upstream = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input) => {
      const url = new URL(String(input));
      expect(url.hostname).toBe('api.weixin.qq.com');
      expect(url.searchParams.get('js_code')).toBe(code);
      return Response.json({ openid: 'test-wechat-' + code });
    });
  try {
    const response = await api.post('/api/v1/auth/wechat/login').send({ code });
    expect(response.status).toBe(200);
    return response.body.data as { token: string; user: { id: string } };
  } finally {
    upstream.mockRestore();
  }
}

// 按外键依赖先清理子表，再创建测试商品、用户会话和管理员，后续请求使用这组固定场景。
beforeAll(async () => {
  await db.session.deleteMany();
  await db.refund.deleteMany();
  await db.shipment.deleteMany();
  await db.payment.deleteMany();
  await db.reservation.deleteMany();
  await db.userCoupon.deleteMany();
  await db.orderItem.deleteMany();
  await db.order.deleteMany();
  await db.cart.deleteMany();
  await db.address.deleteMany();
  await db.sku.deleteMany();
  await db.product.deleteMany();
  await db.category.deleteMany();
  await db.coupon.deleteMany();
  await db.banner.deleteMany();
  await db.user.deleteMany();
  await db.admin.deleteMany();
  await db.category.create({ data: { id: 'home', name: '家居' } });
  const p = await db.product.create({
    data: {
      name: '测试商品',
      categoryId: 'home',
      tagline: '测试',
      description: '测试描述',
      image: '/static/product-1.png',
      skus: {
        create: {
          skuCode: 'TEST',
          specs: { 颜色: '原色' },
          priceCents: 10000,
          stock: 100,
        },
      },
    },
    include: { skus: true },
  });
  skuId = p.skus[0].id;
  await db.admin.create({
    data: {
      username: 'admin',
      passwordHash: hashPassword('test-password-only'),
    },
  });
  userToken = (await loginViaWechat('buyer')).token;
  otherToken = (await loginViaWechat('other')).token;
  adminToken = (
    await api
      .post('/api/v1/auth/admin/login')
      .send({ username: 'admin', password: 'test-password-only' })
  ).body.data.token;
  addressId = (
    await api.post('/api/v1/addresses').set(bearer(userToken)).send({
      receiver: '测试',
      phone: '13800138000',
      region: '上海市 上海市 浦东新区',
      detail: '测试路1号',
      isDefault: true,
    })
  ).body.data.id;
}, 30000);
afterAll(async () => db.$disconnect());
describe('商城真实数据库链路', () => {
  it('共享金额与SKU算法', () => {
    expect(formatPrice(123)).toBe('1.23');
    expect(() => formatPrice(1.1)).toThrow();
    expect(
      matchSku(
        [
          {
            id: 'a',
            skuCode: 'a',
            specs: { 颜色: '白' },
            priceCents: 1,
            stock: 1,
          },
        ],
        { 颜色: '白' },
      )?.id,
    ).toBe('a');
  });
  it('未登录和普通用户不能访问后台', async () => {
    expect((await api.get('/api/v1/admin/orders')).status).toBe(401);
    expect(
      (await api.get('/api/v1/admin/orders').set(bearer(userToken))).status,
    ).toBe(403);
  });
  it('结算报价返回服务端商品明细并合并相同规格', async () => {
    const result = await api
      .post('/api/v1/orders/preview')
      .set(bearer(userToken))
      .send({
        addressId,
        items: [
          { skuId, quantity: 1 },
          { skuId, quantity: 2 },
        ],
      });
    expect(result.status).toBe(200);
    expect(result.body.data).toEqual({
      goodsAmountCents: 30000,
      discountCents: 0,
      shippingCents: 0,
      payableCents: 30000,
      items: [
        {
          skuId,
          productName: '测试商品',
          image: '/static/product-1.png',
          skuSnapshot: { 颜色: '原色' },
          priceCents: 10000,
          quantity: 3,
        },
      ],
    });
  });
  it('服务端报价拒绝客户端总价并校验地址归属', async () => {
    const bad = await api
      .post('/api/v1/orders/preview')
      .set(bearer(userToken))
      .send({ addressId, items: [{ skuId, quantity: 1 }], payableCents: 1 });
    expect(bad.status).toBe(400);
    expect(
      (
        await api
          .post('/api/v1/orders/preview')
          .set(bearer(otherToken))
          .send({ addressId, items: [{ skuId, quantity: 1 }] })
      ).status,
    ).toBe(404);
  });
  it('购物车持久化与数量校验', async () => {
    const c = await api
      .post('/api/v1/cart/items')
      .set(bearer(userToken))
      .send({ skuId, quantity: 2 });
    expect(c.status, JSON.stringify(c.body)).toBe(200);
    expect(
      (await api.get('/api/v1/cart').set(bearer(userToken))).body.data[0]
        .quantity,
    ).toBe(2);
    expect(
      (
        await api
          .patch('/api/v1/cart/items/' + c.body.data.id)
          .set(bearer(otherToken))
          .send({ quantity: 1 })
      ).status,
    ).toBe(404);
    expect(
      (
        await api
          .post('/api/v1/cart/items')
          .set(bearer(userToken))
          .send({ skuId, quantity: 0 })
      ).status,
    ).toBe(400);
  });
  it('重复下单仅扣一次库存，幂等键冲突被拒绝', async () => {
    const before = (await db.sku.findUniqueOrThrow({ where: { id: skuId } }))
      .stock;
    const [a, b] = await Promise.all([
      order(1, 'same-key-test'),
      order(1, 'same-key-test'),
    ]);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(a.body.data.id).toBe(b.body.data.id);
    expect(
      (await db.sku.findUniqueOrThrow({ where: { id: skuId } })).stock,
    ).toBe(before - 1);
    expect((await order(2, 'same-key-test')).status).toBe(409);
  });
  it('并发争抢最后一件不超卖', async () => {
    await db.sku.update({ where: { id: skuId }, data: { stock: 1 } });
    const result = await Promise.all([order(), order()]);
    expect(result.filter((r) => r.status === 200)).toHaveLength(1);
    expect(result.filter((r) => r.status === 409)).toHaveLength(1);
    expect(
      (await db.sku.findUniqueOrThrow({ where: { id: skuId } })).stock,
    ).toBe(0);
    await db.sku.update({ where: { id: skuId }, data: { stock: 100 } });
  });
  it('取消回库且重复取消不重复释放', async () => {
    const o = (await order(2)).body.data;
    const before = (await db.sku.findUniqueOrThrow({ where: { id: skuId } }))
      .stock;
    expect(
      (
        await api
          .post('/api/v1/orders/' + o.id + '/cancel')
          .set(bearer(otherToken))
      ).status,
    ).toBe(404);
    await api.post('/api/v1/orders/' + o.id + '/cancel').set(bearer(userToken));
    await api.post('/api/v1/orders/' + o.id + '/cancel').set(bearer(userToken));
    expect(
      (await db.sku.findUniqueOrThrow({ where: { id: skuId } })).stock,
    ).toBe(before + 2);
  });
  it('优惠券领取、占用、取消释放', async () => {
    const c = await db.coupon.create({
      data: {
        name: '测试券',
        thresholdCents: 9900,
        valueCents: 1000,
        totalQuantity: 1,
        validFrom: new Date(Date.now() - 1000),
        validTo: new Date(Date.now() + 86400000),
      },
    });
    const claim = await api
      .post('/api/v1/coupons/' + c.id + '/claim')
      .set(bearer(userToken));
    expect(claim.status).toBe(200);
    expect(
      (
        await api
          .post('/api/v1/coupons/' + c.id + '/claim')
          .set(bearer(otherToken))
      ).status,
    ).toBe(409);
    const o = await order(1, undefined, claim.body.data.id);
    expect(o.body.data.payableCents).toBe(9000);
    expect(
      (
        await db.userCoupon.findUniqueOrThrow({
          where: { id: claim.body.data.id },
        })
      ).status,
    ).toBe('RESERVED');
    await api
      .post('/api/v1/orders/' + o.body.data.id + '/cancel')
      .set(bearer(userToken));
    expect(
      (
        await db.userCoupon.findUniqueOrThrow({
          where: { id: claim.body.data.id },
        })
      ).status,
    ).toBe('AVAILABLE');
  });
  it('支付失败/取消不改变支付状态，成功幂等，后台发货到收货', async () => {
    const o = (await order()).body.data;
    for (const result of ['failure', 'cancel'])
      expect(
        (
          await api
            .post('/api/v1/payments/mock/confirm')
            .set(bearer(userToken))
            .send({ orderId: o.id, result })
        ).status,
      ).toBe(200);
    expect(
      (await db.payment.findUniqueOrThrow({ where: { orderId: o.id } })).status,
    ).toBe('PENDING');
    for (let i = 0; i < 2; i++)
      expect(
        (
          await api
            .post('/api/v1/payments/mock/confirm')
            .set(bearer(userToken))
            .send({ orderId: o.id })
        ).status,
      ).toBe(200);
    const payment = await db.payment.findUniqueOrThrow({
      where: { orderId: o.id },
    });
    expect(payment.status).toBe('PAID');
    expect(
      (
        await api
          .post('/api/v1/orders/' + o.id + '/cancel')
          .set(bearer(userToken))
      ).status,
    ).toBe(409);
    expect(
      (
        await api
          .post('/api/v1/admin/orders/' + o.id + '/ship')
          .set(bearer(adminToken))
          .send({ carrier: '测试快递', trackingNo: 'TEST001' })
      ).status,
    ).toBe(200);
    expect(
      (
        await api
          .post('/api/v1/orders/' + o.id + '/receive')
          .set(bearer(userToken))
      ).status,
    ).toBe(200);
    expect(
      (await db.order.findUniqueOrThrow({ where: { id: o.id } })).status,
    ).toBe('COMPLETED');
  });
  it('售后审批退款幂等且未发货库存恢复一次', async () => {
    const o = (await order()).body.data;
    await api
      .post('/api/v1/payments/mock/confirm')
      .set(bearer(userToken))
      .send({ orderId: o.id });
    const before = (await db.sku.findUniqueOrThrow({ where: { id: skuId } }))
      .stock;
    const refund = await api
      .post('/api/v1/refunds')
      .set(bearer(userToken))
      .send({ orderId: o.id, reason: '演示退款' });
    expect(refund.status).toBe(200);
    expect(
      (
        await api
          .get('/api/v1/refunds/' + refund.body.data.id)
          .set(bearer(otherToken))
      ).status,
    ).toBe(404);
    for (let i = 0; i < 2; i++)
      expect(
        (
          await api
            .post('/api/v1/admin/refunds/' + refund.body.data.id + '/review')
            .set(bearer(adminToken))
            .send({ approved: true })
        ).status,
      ).toBe(200);
    expect(
      (await db.sku.findUniqueOrThrow({ where: { id: skuId } })).stock,
    ).toBe(before + 1);
    expect(
      (await db.payment.findUniqueOrThrow({ where: { orderId: o.id } })).status,
    ).toBe('REFUNDED');
  });
  it('超时关闭、禁止过期支付并回库', async () => {
    const o = (await order()).body.data;
    await db.order.update({
      where: { id: o.id },
      data: { expireAt: new Date(Date.now() - 1000) },
    });
    expect(
      (
        await api
          .post('/api/v1/payments/mock/confirm')
          .set(bearer(userToken))
          .send({ orderId: o.id })
      ).status,
    ).toBe(409);
    await expireOrders();
    expect(
      (await db.order.findUniqueOrThrow({ where: { id: o.id } })).status,
    ).toBe('CLOSED');
  });
  it('生产环境禁止模拟支付', async () => {
    process.env.NODE_ENV = 'production';
    try {
      const result = await api
        .post('/api/v1/payments/mock/confirm')
        .set(bearer(userToken))
        .send({ orderId: 'test' });
      expect(result.status).toBe(403);
    } finally {
      process.env.NODE_ENV = 'test';
    }
  });
  it('拒绝模拟登录请求与历史模拟账号会话', async () => {
    const login = await api
      .post('/api/v1/auth/wechat/login')
      .send({ code: 'test', mockId: 'demo-user' });
    expect(login.status).toBe(400);

    const user = await db.user.create({ data: { openid: 'mock:legacy-test' } });
    const rawToken = 'legacy-demo-token';
    await db.session.create({
      data: {
        id: digest(rawToken),
        userId: user.id,
        expiresAt: new Date(Date.now() + 60000),
      },
    });
    expect((await api.get('/api/v1/me').set(bearer(rawToken))).status).toBe(
      401,
    );
  });
  it('会话过期失效', async () => {
    const v = await loginViaWechat('expired');
    await db.session.updateMany({
      where: { userId: v.user.id },
      data: { expiresAt: new Date(0) },
    });
    expect((await api.get('/api/v1/me').set(bearer(v.token))).status).toBe(401);
  });
  it('小程序 POST 方法转换及默认地址更新', async () => {
    const r = await api
      .post('/api/v1/addresses/' + addressId)
      .set({ ...bearer(userToken), 'X-HTTP-Method-Override': 'PATCH' })
      .send({
        receiver: '新姓名',
        phone: '13800138000',
        region: '上海市 浦东新区',
        detail: '新地址1号',
        isDefault: true,
      });
    expect(r.status).toBe(200);
    expect(r.body.data.receiver).toBe('新姓名');
  });
  it('后台商品、分类、运营管理与公共目录一致', async () => {
    const category = await api
      .post('/api/v1/admin/categories')
      .set(bearer(adminToken))
      .send({ name: '测试类目', sort: 1, status: true });
    expect(category.status).toBe(200);
    const payload = {
      name: '后台创建商品',
      categoryId: category.body.data.id,
      tagline: '测试',
      description: '描述',
      image: '/static/product-2.png',
      status: true,
      skus: [
        {
          skuCode: 'ADMIN-CREATE',
          image: '/static/product-3.png',
          specs: { 颜色: '白色' },
          priceCents: 8888,
          stock: 5,
        },
      ],
    };
    const product = await api
      .post('/api/v1/admin/products')
      .set(bearer(adminToken))
      .send(payload);
    expect(product.status).toBe(200);
    const detail = await api.get('/api/v1/products/' + product.body.data.id);
    expect(detail.body.data.priceCents).toBe(8888);
    const createdSku = detail.body.data.skus[0];
    expect(createdSku.image).toBe('/static/product-3.png');
    const productPath = '/api/v1/admin/products/' + product.body.data.id;
    const updated = await api
      .patch(productPath)
      .set(bearer(adminToken))
      .send({
        ...payload,
        skus: [{ ...payload.skus[0], id: createdSku.id, image: null }],
      });
    expect(updated.status).toBe(200);
    expect(updated.body.data.skus[0].image).toBeNull();
    expect(
      (
        await api
          .delete('/api/v1/admin/products/' + product.body.data.id)
          .set(bearer(adminToken))
      ).status,
    ).toBe(200);
    expect(
      (await api.get('/api/v1/products/' + product.body.data.id)).status,
    ).toBe(404);
    const banner = await api
      .post('/api/v1/admin/banners')
      .set(bearer(adminToken))
      .send({
        title: '测试活动',
        image: '/static/product-1.png',
        link: '/subpackages/product/list',
        sort: 0,
        status: true,
      });
    expect(banner.status).toBe(200);
    expect(
      (await api.get('/api/v1/banners')).body.data.some(
        (b: { id: string }) => b.id === banner.body.data.id,
      ),
    ).toBe(true);
  });
});
