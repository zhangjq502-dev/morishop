# 工程架构

## Workspace 边界

pnpm workspace：apps/miniapp、apps/admin、apps/server、packages/shared。应用依赖 shared，shared 不引用应用、Node内置模块、Prisma或环境密钥。DCloud 编译器统一锁定同一 vue3 版本。

## 小程序

src/pages 四个 Tab；subpackages 下 search/product/auth/address/order/coupon/refund 七个普通分包；components 统一商品、金额、规格、步进器、地址、订单与状态展示；composables 处理异步加载；stores 保存分类状态；services 封装请求与接口。登录令牌保存在本地，服务端校验会话。商品与购物车从 API 读取，结算不信任客户端总价。

## 管理后台

views 对应登录及8管理模块；router 统一路由/懒加载/登录入口；api 处理请求与错误；stores 管理会话令牌。前端路由限制只是体验，服务端每个 admin 请求验证数据库管理员会话。

## 服务端与数据库

src/app.ts 显式声明 Zod 请求契约和路由；modules/order/service.ts 封装报价、幂等、库存、支付与超时；security.ts 负责 scrypt 密码和随机会话令牌摘要；db.ts 管理 Prisma。当前 MVP 使用单 API 进程，定时关闭过期单，可并发重复执行，状态转换幂等。

MySQL主外键/唯一索引；Prisma可序列化事务及死锁重试；库存条件更新含版本号；订单创建、券占用和预留在同一事务，关闭反向释放。支付与取消基于状态竞争，订单归属始终由服务端会话约束。金额数据库 BIGINT，JSON边界转整数分，输入和数量上限保证范围安全。

## 验证与部署

专用 morishop_test 数据库跑 Vitest/Supertest，测试强制库名检查；prisma/migrations 为初始迁移，seed 幂等初始化。compose 提供 MySQL8；README 描述本地运行和模拟/真实凭证边界。生产禁用开发登录与模拟支付；真实支付接口未实现。
