import { Prisma } from '@prisma/client';
import { randomUUID, createHash } from 'node:crypto';
import { db } from '../../db';
import { ensure, HttpError } from '../../errors';
export interface Checkout {
  addressId: string;
  items: { skuId: string; quantity: number }[];
  couponId?: string;
}
export const orderInclude = {
  items: true,
  payment: true,
  shipment: true,
  refund: true,
} as const;
// 交易流程采用 Serializable 隔离级别。Prisma 报告写冲突或死锁 P2034 时最多重试三次，回调需能从头重跑。
export async function transaction<T>(
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await db.$transaction(fn, {
        isolationLevel: 'Serializable',
        maxWait: 10000,
        timeout: 15000,
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2034' &&
        i < 3
      )
        continue;
      throw e;
    }
  }
}
// 报价同时供预览和创建订单调用。查询时校验地址归属、规格上架和库存，合并重复 SKU，再用数据库中的价格计算整数分金额。
export async function quote(
  tx: Prisma.TransactionClient,
  userId: string,
  input: Checkout,
) {
  const address = await tx.address.findFirst({
    where: { id: input.addressId, userId },
  });
  ensure(address, 404, '收货地址不存在');
  const merged = new Map<string, number>();
  for (const i of input.items)
    merged.set(i.skuId, (merged.get(i.skuId) || 0) + i.quantity);
  const lines = [];
  let goods = 0n;
  for (const [skuId, quantity] of [...merged].sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    ensure(quantity <= 99, 400, '单规格最多99件');
    const sku = await tx.sku.findUnique({
      where: { id: skuId },
      include: { product: true },
    });
    ensure(sku && sku.product.status, 404, '商品已下架');
    ensure(sku.stock >= quantity, 409, '库存不足');
    goods += sku.priceCents * BigInt(quantity);
    lines.push({ sku, quantity });
  }
  let discount = 0n;
  let coupon = null;
  if (input.couponId) {
    coupon = await tx.userCoupon.findFirst({
      where: { id: input.couponId, userId, status: 'AVAILABLE' },
      include: { coupon: true },
    });
    ensure(coupon, 409, '优惠券不可用');
    const c = coupon.coupon;
    const now = new Date();
    ensure(
      c.validFrom <= now && c.validTo >= now && goods >= c.thresholdCents,
      409,
      '优惠券未满足使用条件',
    );
    discount = c.valueCents > goods ? goods : c.valueCents;
  }
  const shipping = goods >= 9900n ? 0n : 800n;
  return {
    address,
    lines,
    coupon,
    goodsAmountCents: goods,
    discountCents: discount,
    shippingCents: shipping,
    payableCents: goods - discount + shipping,
  };
}
export async function createOrder(
  userId: string,
  input: Checkout,
  key: string,
) {
  // 先按 SKU ID 排列请求商品再算摘要。相同用户用同一个幂等键重试时，只有请求摘要一致才复用原订单。
  const canonical = {
    ...input,
    items: [...input.items].sort((a, b) => a.skuId.localeCompare(b.skuId)),
  };
  const hash = createHash('sha256')
    .update(JSON.stringify(canonical))
    .digest('hex');
  const existing = async () => {
    const o = await db.order.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey: key } },
      include: orderInclude,
    });
    if (o) ensure(o.requestHash === hash, 409, '幂等键对应不同请求');
    return o;
  };
  const found = await existing();
  if (found) return found;
  try {
    return await transaction(async (tx) => {
      const q = await quote(tx, userId, input);
      // 只有当前库存足够且版本与报价时一致才扣减。任何一行失败会回滚同一事务中已经扣减的其他规格。
      for (const { sku, quantity } of q.lines) {
        const changed = await tx.sku.updateMany({
          where: { id: sku.id, stock: { gte: quantity }, version: sku.version },
          data: { stock: { decrement: quantity }, version: { increment: 1 } },
        });
        ensure(changed.count === 1, 409, '库存发生变化，请重试');
      }
      // 把收货信息、商品名、规格和单价写入订单快照。未来编辑地址或商品时，订单仍展示成交时的数据。
      const o = await tx.order.create({
        data: {
          userId,
          idempotencyKey: key,
          requestHash: hash,
          orderNo: 'MS' + Date.now() + randomUUID().slice(0, 8),
          goodsAmountCents: q.goodsAmountCents,
          discountCents: q.discountCents,
          shippingCents: q.shippingCents,
          payableCents: q.payableCents,
          receiverSnapshot: {
            receiver: q.address.receiver,
            phone: q.address.phone,
            region: q.address.region,
            detail: q.address.detail,
          },
          expireAt: new Date(Date.now() + 15 * 60 * 1000),
          items: {
            create: q.lines.map(({ sku, quantity }) => ({
              skuId: sku.id,
              productName: sku.product.name,
              image: sku.image || sku.product.image,
              skuSnapshot: sku.specs as Prisma.InputJsonValue,
              priceCents: sku.priceCents,
              quantity,
            })),
          },
          reservations: {
            create: q.lines.map(({ sku, quantity }) => ({
              skuId: sku.id,
              quantity,
            })),
          },
          payment: { create: {} },
        },
        include: orderInclude,
      });
      // 库存、订单、支付初始记录、优惠券占用和购物车清理都在同一事务。任何一步失败时，这些写入一起回滚。
      if (q.coupon) {
        const c = await tx.userCoupon.updateMany({
          where: { id: q.coupon.id, status: 'AVAILABLE' },
          data: { status: 'RESERVED', usedOrderId: o.id },
        });
        ensure(c.count === 1, 409, '优惠券已占用');
      }
      await tx.cart.deleteMany({
        where: { userId, skuId: { in: q.lines.map((l) => l.sku.id) } },
      });
      return o;
    });
  } catch (e) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === 'P2002'
    ) {
      const o = await existing();
      if (o) return o;
    }
    throw e;
  }
}
// 取消和定时关闭共用这个入口。待支付状态只能成功流转一次，成功分支负责回库存、归还券和关闭支付。
export async function closeOrder(
  id: string,
  userId: string | undefined,
  status: 'CANCELED' | 'CLOSED',
) {
  return transaction(async (tx) => {
    const o = await tx.order.findFirst({
      where: { id, ...(userId ? { userId } : {}) },
      include: { reservations: true },
    });
    ensure(o, 404, '订单不存在');
    if (['CANCELED', 'CLOSED'].includes(o.status)) return o;
    ensure(o.status === 'PENDING_PAYMENT', 409, '当前订单不可关闭');
    const changed = await tx.order.updateMany({
      where: { id, status: 'PENDING_PAYMENT' },
      data: { status },
    });
    ensure(changed.count === 1, 409, '订单状态发生变化');
    for (const r of o.reservations)
      if (r.status === 'RESERVED') {
        await tx.sku.update({
          where: { id: r.skuId },
          data: { stock: { increment: r.quantity }, version: { increment: 1 } },
        });
      }
    await tx.reservation.updateMany({
      where: { orderId: id, status: 'RESERVED' },
      data: { status: 'RELEASED' },
    });
    await tx.userCoupon.updateMany({
      where: { usedOrderId: id, status: 'RESERVED' },
      data: { status: 'AVAILABLE', usedOrderId: null },
    });
    await tx.payment.update({
      where: { orderId: id },
      data: { status: 'CLOSED' },
    });
    return tx.order.findUnique({ where: { id }, include: orderInclude });
  });
}
// 每轮取最多 100 条已到期的待支付订单。如果查询后订单被其他操作推进到了不可关闭的状态，跳过该 409 并处理下一条。
export async function expireOrders() {
  const list = await db.order.findMany({
    where: { status: 'PENDING_PAYMENT', expireAt: { lte: new Date() } },
    select: { id: true },
    take: 100,
  });
  for (const o of list) {
    try {
      await closeOrder(o.id, undefined, 'CLOSED');
    } catch (e) {
      if (!(e instanceof HttpError && e.status === 409)) throw e;
    }
  }
}
// 模拟付款已成功时直接返回原订单。首次成功要同时推进订单与支付，转正先前预留的库存和优惠券。
export async function pay(userId: string, id: string) {
  return transaction(async (tx) => {
    const o = await tx.order.findFirst({
      where: { id, userId },
      include: orderInclude,
    });
    ensure(o, 404, '订单不存在');
    if (o.payment?.status === 'PAID') return o;
    ensure(
      o.status === 'PENDING_PAYMENT' && o.expireAt > new Date(),
      409,
      '订单无法支付',
    );
    const changed = await tx.order.updateMany({
      where: { id, status: 'PENDING_PAYMENT' },
      data: { status: 'PENDING_SHIPMENT' },
    });
    ensure(changed.count === 1, 409, '订单状态发生变化');
    await tx.payment.update({
      where: { orderId: id },
      data: {
        status: 'PAID',
        paidAt: new Date(),
        transactionNo: 'MOCK-' + randomUUID(),
      },
    });
    await tx.reservation.updateMany({
      where: { orderId: id, status: 'RESERVED' },
      data: { status: 'CONSUMED' },
    });
    await tx.userCoupon.updateMany({
      where: { usedOrderId: id, status: 'RESERVED' },
      data: { status: 'USED' },
    });
    return tx.order.findUnique({ where: { id }, include: orderInclude });
  });
}
