# API 与状态约定

前缀 `/api/v1`，响应 `{code,message,data,requestId}`，成功 code=0，失败 HTTP状态码及同名code；分页资源 products/orders/admin产品/订单/用户/售后使用 `{items,nextCursor}`，全量小型字典和购物车/地址为数组。分页传 limit(1—100)、cursor；商品支持 keyword/categoryId/sort(default/priceAsc/priceDesc)。

- 公共：GET health/categories/banners/products/products/:id。
- 登录：POST auth/wechat/login（仅接收微信登录返回的 code）、auth/admin/login（username/password）、auth/logout。
- 用户：GET me、PATCH me、PATCH me/avatar；地址 GET/POST addresses、PATCH/DELETE addresses/:id。
- 购物车：GET cart、POST cart/items、PATCH/DELETE cart/items/:id。
- 券：GET coupons/available、coupons/mine，POST coupons/:id/claim。
- 订单：POST orders/preview 和 orders，GET orders、orders/:id、orders/:id/payment-status；POST orders/:id/cancel、orders/:id/receive。
- 支付：POST payments/mock/confirm（orderId/result），仅开发；POST payments/wechat/prepare 返回501。
- 售后：POST refunds（orderId/reason），GET refunds/:id。
- 管理：GET admin/dashboard；GET/POST/PATCH/DELETE admin/products 与 categories；GET admin/orders、admin/orders/:id，POST admin/orders/:id/ship；GET admin/refunds，POST admin/refunds/:id/review；GET/POST/PATCH admin/coupons；GET admin/users；GET/POST/PATCH/DELETE admin/banners。PATCH/DELETE使用对应资源/:id。

用户和管理接口携带 Bearer token；令牌24小时到期，注销后服务端删除。POST orders 必须携带8—100字符 Idempotency-Key，同一用户同一键不同请求返回409。报价输入仅 addressId、items[{skuId,quantity}]、可选 couponId（用户券ID），额外总价字段被拒绝。
报价返回商品金额、优惠、运费和应付金额，并包含 `items`。每项返回 `skuId`、`productName`、`image`、`skuSnapshot`、`priceCents` 和 `quantity`，用于订单确认页展示。
商品 SKU 的 `image` 可选。后台更新时省略该字段会保留已有图片，传 `null` 或空字符串会清除专用图片。缺少规格图时，小程序和订单快照使用商品封面。

订单：PENDING_PAYMENT → PENDING_SHIPMENT → SHIPPED → COMPLETED；待付可CANCELED/CLOSED；演示退款成功为REFUNDED。库存预留RESERVED → CONSUMED/RELEASED。券AVAILABLE → RESERVED → USED；关闭恢复AVAILABLE。售后PENDING → REFUNDED/REJECTED，不重开申请。

详细输入约束见 apps/server/src/app.ts 中 Zod schema；跨端 DTO 和状态展示见 packages/shared/src/index.ts。

## 用户资料

- `GET /me` 返回当前会话的资料，包含 `nickname` 和可空的 `avatarUrl`。微信登录响应的用户资料也包含这两个字段。
- `PATCH /me` 接收 `{nickname}`，去掉首尾空白后长度为 1 至 30，返回更新后的昵称。
- `PATCH /me/avatar` 接收 `{base64}`，支持 JPEG、PNG 和 WebP，解码后最多 96 KB，返回头像 Data URL。
- 头像文件默认写在服务端工作目录的 `.local-data/avatars`，部署时可用 `AVATAR_STORAGE_DIR` 指向持久化目录。
