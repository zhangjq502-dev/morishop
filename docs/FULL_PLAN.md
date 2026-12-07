# 完整项目实施计划

用户授权从 S1 推进到 S6，范围以 PRD 为准。保留 pnpm workspace；shared 仅跨端代码。

1. S2：商品列表/详情、规格选择、购物车、搜索。
2. S3：Express + Prisma/MySQL、Zod 校验、微信及开发登录、持久化。
3. S4：地址、优惠券、订单报价/库存事务/幂等、模拟支付、取消/超时、收货。
4. S5：后台鉴权、商品/分类/订单/售后/券/用户/Banner 管理。
5. S6：API 集成测试、三个应用构建、README 和演示验收记录。

修改：apps/server、apps/admin、apps/miniapp、packages/shared、docs、根配置。真实支付不在 MVP 范围；微信登录需要用户自有资质。后台和模拟接口均由服务端验证权限。
