import { Prisma } from '@prisma/client';
import { db } from '../src/db';

/**
 * 长列表性能验证数据：批量造商品，用来观察虚拟列表在几百条数据下的渲染表现。
 * 默认 600 条，可用 SEED_BULK_PRODUCTS=1200 调整。
 * 与 seed.ts 分开，避免演示库被压测数据污染。
 */
const TOTAL = Number(process.env.SEED_BULK_PRODUCTS || 600);
const categories = [
  ['home', '自然家居'],
  ['digital', '数码配件'],
  ['daily', '日常好物'],
] as const;
const colors = ['原色', '深色'];

async function main() {
  for (const [id, name] of categories)
    await db.category.upsert({
      where: { id },
      create: { id, name },
      update: {},
    });

  const products = Array.from({ length: TOTAL }, (_, i) => {
    const id = 'bulk-' + String(i + 1).padStart(4, '0');
    return {
      id,
      name: '压测商品 ' + String(i + 1).padStart(3, '0'),
      categoryId: categories[i % categories.length][0],
      tagline: '长列表渲染验证数据',
      description: '由 seed-bulk 批量生成的演示商品，仅用于列表性能验证。',
      image: `/static/product-${(i % 4) + 1}.png`,
      status: true,
      priceCents: BigInt(1900 + ((i * 137) % 8800)),
    };
  });

  const skus = products.flatMap((p) =>
    colors.map((color, k) => ({
      id: `${p.id}-${k}`,
      productId: p.id,
      skuCode: `BULK-${p.id}-${k}`,
      specs: { 颜色: color } as Prisma.InputJsonValue,
      priceCents: p.priceCents + BigInt(k * 1000),
      stock: 100,
      version: 0,
    })),
  );

  await db.product.createMany({ data: products, skipDuplicates: true });
  await db.sku.createMany({ data: skus, skipDuplicates: true });
  console.log(`批量数据完成：${TOTAL} 个商品 / ${skus.length} 个 SKU`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
