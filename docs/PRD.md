# MoriShop 森选商城 — 产品需求文档 PRD v1.0

## 1. 项目目标与边界

项目：单商户 B2C 微信电商小程序，兼附 Vue3 管理后台和 Node.js API，面向 3 年前端开发求职作品。完整跑通浏览商品 → SKU 选择 → 购物车 → 订单预览 → 下单 → 模拟支付 → 发货 → 收货 → 售后。

**首版范围**：单商户、单仓库、标准实物商品、普通快递；商品类目家居、数码配件、生活日用品。**暂不开发**多商户入驻、复杂分销、直播、秒杀、真实微信收款。正式支付需要微信支付商户资质、服务端签名/回调校验。

## 2. 技术架构

- 小程序 `apps/miniapp`: uni-app + Vue 3 + TypeScript + Pinia + SCSS；在微信开发者工具真机预览。
- 管理端 `apps/admin`: Vue3 + Vite + TypeScript + Element Plus + Pinia + Vue Router + ECharts（可后置）。
- API `apps/server`: Node.js + Express + TypeScript + Prisma + Zod；MySQL 8。
- 公共 `packages/shared`: DTO、状态枚举、金额工具和共享类型，不包含 Node 特有模块。
- 工程：pnpm workspace、ESLint、Prettier、Vitest、Supertest、.env.example、README。
- Redis 不是 MVP 必须项，确有需要再引入。
- 必须使用真实可安装、相互兼容的依赖版本；不能假装命令已经执行成功。

## 3. 设计系统

品牌 MoriShop / 森选商城；关键词：自然、留白、现代生活方式、精致。

- 主色 `#244B43`；背景 `#F7F6F2`；强调 `#D9A86C`；正文 `#242424`；次要字色 `#6B746F`。
- 页面左右间距 `32rpx`；卡片圆角 `16rpx`；图片 1:1；卡片间距 `24rpx`；移动端布局遵循安全区域；统一使用 SCSS tokens。
- 建立 ProductCard、PriceText、SkuSelector、QuantityStepper、CouponCard、AddressCard、OrderCard、EmptyState、LoadingState。
- 尽量避免每页新设计一套风格；未授权图像不要直接复制真实品牌素材。初期可使用本地占位图与测试商品数据。

## 4. 小程序页面（18 个）

主 Tab：`pages/index/index` 首页；`pages/category/index` 分类；`pages/cart/index` 购物车；`pages/user/index` 我的。
其他页面按合理分包：

1. 搜索 `search/index`：历史、关键词、空状态。
2. 商品列表 `product/list`：类目/排序/分页/筛选。
3. 商品详情 `product/detail`：轮播、价格、规格、库存、加入购物车。
4. 订单确认 `order/confirm`：地址、商品、优惠券、运费、应付金额。
5. 支付结果 `order/payment-result`：查询服务端真实支付状态。
6. 订单列表 `order/list`：状态筛选、分页。
7. 订单详情 `order/detail`：状态、物流、操作。
8. 微信登录 `auth/login`：uni.login -> 服务端会话。
9. 地址列表 `address/list`：增删改、选择默认。
10. 地址编辑 `address/edit`：校验姓名手机号地区详细地址。
11. 领券中心 `coupon/center`。
12. 我的优惠券 `coupon/mine`。
13. 申请售后 `refund/apply`。
14. 售后详情 `refund/detail`。
    共 4 个 Tab + 14 个普通业务页面 = 18 页面。

## 5. 管理端页面（8 个）

工作台、商品管理、分类管理、订单管理、售后管理、优惠券管理、用户管理、运营管理（Banner/推荐）。使用管理员登录与服务端鉴权；商品规格库存管理；订单发货和审核退款；工作台统计可后置。

## 6. 数据模型与约束

核心实体：

- users(id, openid unique, nickname, avatar_url, created_at)
- user_addresses(id, user_id, receiver, phone, region, detail, is_default)
- categories(id, parent_id nullable, name, sort, status)
- products(id, category_id, name, description, cover_url, status)
- product_skus(id, product_id, sku_code unique, specs JSON, price_cents BIGINT, stock INT, version)
- carts(id, user_id, sku_id, quantity, unique(user_id,sku_id))
- orders(id, order_no unique, user_id, status, goods_amount_cents, discount_cents, shipping_cents, payable_cents, receiver_snapshot JSON, expire_at, created_at)
- order_items(id, order_id, sku_id, product_name, sku_snapshot JSON, price_cents, quantity)
- payments(id, order_id, method, transaction_no nullable, status, paid_at nullable, raw_callback_digest nullable)
- inventory_reservations(id, order_id, sku_id, quantity, status)
- coupons(id, type, threshold_cents, value_cents, valid_from, valid_to, total_quantity)
- user_coupons(id, user_id, coupon_id, status, used_order_id nullable)
- shipments(id, order_id, carrier, tracking_no, shipped_at)
- refunds(id, order_id, order_item_id nullable, amount_cents, reason, status)
- admin_users(id, username unique, password_hash, role)
- banners(id, image_url, link, sort, status)

规则：金额整数分；订单商品/收货地址必须存快照；主外键与业务唯一索引；重要状态转换服务端校验；订单创建和库存预留使用数据库事务及条件更新防止超卖；订单取消与超时关闭释放预留库存，注意并发幂等；优惠券核销与退款需明确定义。禁止客户端传入的总价成为订单权威数据。身份、地址、订单权限服务端验证。

## 7. API 合约草案 `/api/v1`

统一 `{code,message,data,requestId}`，列表 `{items,nextCursor}`；接口应有输入校验和错误码。

- POST `/auth/wechat/login`; GET `/me`
- GET `/banners`; GET `/categories`; GET `/products`; GET `/products/:id`
- GET/POST `/addresses`; PATCH/DELETE `/addresses/:id`
- GET `/cart`; POST `/cart/items`; PATCH/DELETE `/cart/items/:id`
- POST `/orders/preview`; POST `/orders`（幂等键）；GET `/orders`; GET `/orders/:id`; POST `/orders/:id/cancel`
- POST `/payments/mock/confirm` (仅本地/演示环境，需服务端禁止生产启用)
- POST `/payments/wechat/prepare`（正式版预留）；GET `/orders/:id/payment-status`
- GET `/coupons/available`; POST `/coupons/:id/claim`; GET `/coupons/mine`
- POST `/refunds`; GET `/refunds/:id`
- 管理员前缀 `/admin`: 商品 CRUD、分类、订单列表/详情/发货、售后审批、优惠券、Banner、统计。

## 8. 关键业务流程

1. 登录：uni.login 获取 code -> 服务端通过微信接口换取身份标识 -> 建立用户 -> 签发业务 Token。服务端保管 AppSecret，开发环境支持 mock 登录但严禁生产绕过登录。
2. SPU/SKU：选择规格后匹配 SKU，自动刷新价格/库存/图片；不可用组合禁用；加入购物车前服务器校验。
3. 购物车：SKU + 数量，服务端为准；勾选和金额显示前端计算，但订单以服务器价格为准。
4. 下单：服务端重新查价格、有效优惠、运费、库存 -> 事务预留库存并创建 PENDING_PAYMENT -> 返回订单号；重复提交幂等。
5. 订单状态：PENDING_PAYMENT -> PENDING_SHIPMENT -> SHIPPED -> COMPLETED；待支付可 CANCELED/CLOSED；售后独立状态。
6. 支付：MVP 采用演示环境服务端模拟支付，覆盖成功/失败/取消。真实微信支付需服务端下单、客户端 requestPayment、异步通知验签验密、金额核对及服务端查单，不能仅信客户端回调。
7. 取消/超时：释放库存预留、回滚优惠券占用，幂等处理并发回调/关闭。
8. 售后：申请、审核、退款状态、订单与支付记录关联，MVP 不执行真实退款。

## 9. 性能 / 体验 / 质量

- 主包与业务分包；商品分页；图片尺寸优化、懒加载；Skeleton/Empty/Error；重复请求处理；购物车状态缓存与服务端同步；列表稳定 key。
- 合理校验边界与错误状态；应用端无 secrets；管理员接口后端权限检查；不把微信密钥提交 Git。
- 测试重点：SKU 匹配、金额计算、订单状态转换、重复下单、库存不足、取消恢复库存、非法越权、Token 失效、mock 支付幂等。
- 每个阶段有可运行演示，并记录安装步骤、验收清单、真实优化测量数据，禁止编造优化百分比。

## 10. 六阶段执行

S1 工程搭建 + 设计系统 + 小程序首页和分类（用可替换的 mock 数据，真实构建通过）。
S2 商品列表详情 + SKU + 购物车 + Pinia。
S3 Node/Prisma/MySQL + 商品接口 + 微信登录/开发 mock 登录 + 购物车持久化。
S4 收货地址 + 订单预览/创建 + 库存事务 + 模拟支付 + 订单列表详情。
S5 管理后台商品/订单/发货/售后/优惠券；连通 API。
S6 性能分析、业务测试、修复、README、演示数据、简历项目总结。

**验收**：可用微信开发者工具运行首页；商品到下单模拟支付全链路；管理端发货；订单状态合法；测试覆盖关键算法与幂等；README 的命令在开发机上实际跑通。
