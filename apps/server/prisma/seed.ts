import { db } from '../src/db';
import { hashPassword } from '../src/security';
if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 12)
  throw new Error('设置至少12位 ADMIN_PASSWORD 后运行 seed');
// 固定 ID 让重复运行可以识别已有演示记录。先建分类，再为每件示例商品创建两种规格。
for (const [id, name] of [
  ['home', '自然家居'],
  ['digital', '数码配件'],
  ['daily', '日常好物'],
])
  await db.category.upsert({ where: { id }, create: { id, name }, update: {} });
const darkOrganizerImage = '/static/product-1-dark.png';
const names = ['原木桌面收纳', '便携充电搭档', '日常随行杯', '棉麻收纳篮'];
for (let i = 0; i < 4; i++) {
  const id = String(i + 1);
  await db.product.upsert({
    where: { id },
    update: {},
    create: {
      id,
      priceCents: [6900, 9900, 5900, 3900][i],
      name: names[i],
      categoryId: ['home', 'digital', 'daily', 'home'][i],
      image: `/static/product-${id}.png`,
      tagline: '精心挑选 · 简单生活',
      description: '为日常留一点从容。原创演示商品，图片为几何占位图。',
      skus: {
        create: ['原色', '深色'].map((color, k) => ({
          id: `sku-${id}-${k}`,
          skuCode: `MORI-${id}-${k}`,
          specs: { 颜色: color },
          image: i === 0 && k === 1 ? darkOrganizerImage : null,
          priceCents: BigInt([6900, 9900, 5900, 3900][i] + k * 1000),
          stock: 100,
        })),
      },
    },
  });
}
// 只补旧版的演示规格图，保留后台已经配置的其他图片。
await db.sku.updateMany({
  where: {
    id: 'sku-1-1',
    skuCode: 'MORI-1-1',
    product: { name: '原木桌面收纳' },
    OR: [{ image: null }, { image: '/static/product-4.png' }],
  },
  data: { image: darkOrganizerImage },
});
await db.admin.upsert({
  where: { username: 'admin' },
  create: {
    username: 'admin',
    passwordHash: hashPassword(process.env.ADMIN_PASSWORD),
  },
  update: { passwordHash: hashPassword(process.env.ADMIN_PASSWORD) },
});
await db.coupon.upsert({
  where: { id: 'welcome' },
  update: {},
  create: {
    id: 'welcome',
    name: '新人满99减10',
    thresholdCents: 9900,
    valueCents: 1000,
    validFrom: new Date('2026-01-01'),
    validTo: new Date('2030-01-01'),
    totalQuantity: 1000,
  },
});
await db.banner.upsert({
  where: { id: 'welcome' },
  update: {},
  create: {
    id: 'welcome',
    title: '把自然，带回生活',
    image: '/static/product-1.png',
    link: '/subpackages/product/list',
    sort: 0,
  },
});
await db.$disconnect();
console.log('演示数据就绪；管理员 admin，密码为你设置的 ADMIN_PASSWORD');
