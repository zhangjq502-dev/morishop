# API 与状态约定

前缀 `/api/v1`，响应 `{code,message,data,requestId}`，成功 code=0，失败 HTTP状态码及同名code；分页资源 products/orders/admin产品/订单/用户/售后使用 `{items,nextCursor}`，全量小型字典和购物车/地址为数组。分页传 limit(1—100)、cursor；商品支持 keyword/categoryId/sort(default/priceAsc/priceDesc)。

- 公共：GET health/categories/banners/products/products/:id。
- 登录：POST auth/wechat/login（code；开发可 mockId）、auth/admin/login（username/password）、auth/logout。
- 用户：GET me；地址 GET/POST addresses、PATCH/DELETE addresses/:id。
- 购物车：GET cart、POST cart/items、PATCH/DELETE cart/items/:id。
- 券：GET coupons/available、coupons/mine，POST coupons/:id/claim。
- 订单：POST orders/preview 和 orders，GET orders、orders/:id、orders/:id/payment-status；POST orders/:id/cancel、orders/:id/receive。
- 支付：POST payments/mock/confirm（orderId/result），仅开发；POST payments/wechat/prepare 返回501。
- 售后：POST refunds（orderId/reason），GET refunds/:id。
- 管理：GET admin/dashboard；GET/POST/PATCH/DELETE admin/products 与 categories；GET admin/orders、admin/orders/:id，POST admin/orders/:id/ship；GET admin/refunds，POST admin/refunds/:id/review；GET/POST/PATCH admin/coupons；GET admin/users；GET/POST/PATCH/DELETE admin/banners。PATCH/DELETE使用对应资源/:id。

用户和管理接口携带 Bearer token；令牌24小时到期，注销后服务端删除。POST orders 必须携带8—100字符 Idempotency-Key，同一用户同一键不同请求返回409。报价输入仅 addressId、items[{skuId,quantity}]、可选 couponId（用户券ID），额外总价字段被拒绝。

订单：PENDING_PAYMENT → PENDING_SHIPMENT → SHIPPED → COMPLETED；待付可CANCELED/CLOSED；演示退款成功为REFUNDED。库存预留RESERVED → CONSUMED/RELEASED。券AVAILABLE → RESERVED → USED；关闭恢复AVAILABLE。售后PENDING → REFUNDED/REJECTED，不重开申请。

详细输入约束见 apps/server/src/app.ts 中 Zod schema；跨端 DTO 和状态展示见 packages/shared/src/index.ts。
