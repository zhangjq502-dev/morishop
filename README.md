# MoriShop / 森选商城

单商户 B2C 演示商城：uni-app 微信小程序、Vue 管理后台、Express API、Prisma/MySQL，采用 pnpm workspace。实现商品 → SKU → 购物车 → 地址/优惠 → 下单 → 模拟支付 → 后台发货 → 收货 → 演示售后。真实收款与真实退款不在本项目范围。

## 环境与目录

实际构建环境 Node 22.22.1、pnpm 12.4.2。部署目标 MySQL 8.0；本机实际数据库验证使用隔离 MySQL 9.6（Docker daemon 未启动）。

- apps/miniapp：四个 Tab + 14 个分包页面；Vue 3、Pinia、SCSS。
- apps/admin：后台登录与 8 个管理模块；Vue Router、Element Plus、Pinia。
- apps/server：Express 5、Zod、数据库会话、Prisma schema/迁移/seed、Vitest/Supertest。
- packages/shared：跨端 DTO、订单状态、金额与 SKU 工具，不含 Node 专用模块。
- docs：需求、架构、实施计划、决策、验收与真实验证记录。

## 首次启动

在项目根目录执行，先准备自己的本地配置。所有 `.env.example` 均为占位值，不能直接用于部署。

```sh
pnpm install
cp .env.example .env
cp apps/server/.env.example apps/server/.env
cp apps/miniapp/.env.example apps/miniapp/.env
```

编辑根 `.env`，设置两个本地数据库密码。启动 Docker Desktop 后：

```sh
docker compose up -d --wait
```

编辑 `apps/server/.env`，使 DATABASE_URL 与根 `.env` 中的应用密码一致；设置至少 12 位 ADMIN_PASSWORD。含特殊字符的 URL 密码需百分号编码。也可使用自己的隔离 MySQL 8 数据库，无需 Docker。

```sh
pnpm run db:generate
pnpm --filter @morishop/server exec prisma migrate deploy
pnpm run db:seed
```

如果 Prisma 官方二进制域名无法解析，可只为本次生成指定镜像：

```sh
PRISMA_ENGINES_MIRROR=https://registry.npmmirror.com/-/binary/prisma pnpm run db:generate
```

三个终端分别运行：

```sh
pnpm run dev:server
pnpm run dev:admin
pnpm run dev:mp-weixin
```

后台访问 `http://127.0.0.1:5173`；账号 `admin`，密码为你设置的 ADMIN_PASSWORD。`ADMIN_ORIGIN` 与后台来源一致（例如 http://127.0.0.1:5173）。API 健康检查 `/api/v1/health`。

微信开发者工具导入 `apps/miniapp/dist/dev/mp-weixin`。在 manifest.json 填自己的小程序 AppID。开发工具本机联调可关闭合法域名校验；真机需可访问的 HTTPS API、合法域名和对应 AppID。API 默认只监听 127.0.0.1；真机应通过正确配置的 HTTPS 代理访问。不要把 AppSecret 放到小程序。

## 演示登录和支付

小程序 `.env` 的 `VITE_ENABLE_MOCK=true` 只在 `uni` 开发构建生效；服务端同时需要 `NODE_ENV=development` 和 `ENABLE_MOCK=true`。点击“我的 → 开发演示登录”，同一 demo-user 会话使用服务端持久化数据。

`pnpm run build` 为生产构建，小程序隐藏模拟入口。真实微信登录需服务端 WECHAT_APPID/WECHAT_SECRET；生产环境开启 ENABLE_MOCK 会拒绝启动。生产构建不提供模拟收款入口，正式微信支付接口明确返回 501，不能作为真实支付项目上线。

## 验收路径

1. seed 后首页/分类展示 4 个演示商品，每个商品 2 个规格。
2. 登录 → 领新人券 → 商品详情选择规格 → 加入购物车。
3. 添加收货地址 → 勾选购物车 → 服务端报价 → 选择券 → 提交订单。
4. 订单详情模拟成功、失败、取消支付；支付结果页查询服务端状态。
5. 后台订单管理填写物流 → 发货；小程序确认收货。
6. 小程序申请售后 → 后台审批 → 查看演示退款结果。
7. 后台可维护商品/SKU库存、分类、优惠券和 Banner；用户列表为只读。

图片是本地几何占位图；新增商品可用 `/static/product-1.png` 等现有资源，或配置小程序允许的 HTTPS 图片。Banner 链接使用已注册的小程序页面路径。搜索和价格排序支持游标分页；分类页为首批预览，点击“查看分类全部商品”进入分页列表。

## 加载与渲染优化

- 首页走 `GET /api/v1/home` 聚合接口，分类 + Banner + 首批商品一次返回。
- 商品列表使用双列虚拟列表（`components/VirtualGrid.vue`），只渲染可视区与上下缓冲行，其余用占位高度撑起滚动条；首屏用骨架屏占位。
- 列表分页由 `composables/usePagedList.ts` 统一处理游标、互斥、结束状态与去重；`usePage.ts` 用序号隔离过期响应。
- 请求层对 GET 做 30s 读缓存与在途请求合并，写操作后清空读缓存。
- `pages.json` 配置了 `preloadRule`（首页 Wi-Fi 预下载商品/搜索分包等），`manifest.json` 开启 `lazyCodeLoading: requiredComponents`。
- 想看长列表表现，先造压测数据再进列表页：

```sh
pnpm run db:seed:bulk                 # 默认 600 商品 / 1200 SKU
SEED_BULK_PRODUCTS=1200 pnpm run db:seed:bulk
```

压测数据前缀为 `bulk-`，与 `db:seed` 的 4 个演示商品互不影响。

## 检查与测试

```sh
pnpm run lint
pnpm run typecheck
pnpm run build
pnpm run format:check
pnpm peers check
```

测试会清理测试库，代码强制 DATABASE_URL 包含 `morishop_test`；必须使用专用测试数据库，勿将业务数据放入其中。

```sh
# 先在专用实例创建 morishop_test；为此命令提供测试库 URL
DATABASE_URL='mysql://USER:PASSWORD@127.0.0.1:3307/morishop_test' pnpm --filter @morishop/server exec prisma db push
DATABASE_URL='mysql://USER:PASSWORD@127.0.0.1:3307/morishop_test' pnpm run test
```

构建输出：小程序 `apps/miniapp/dist/build/mp-weixin`，后台 `apps/admin/dist`，服务端 `apps/server/dist/index.js`。运行编译服务端：在 apps/server 下执行 `node dist/index.js`，确保该目录有正确 `.env`。

## 业务边界

服务端以数据库价格为准；库存使用事务及条件更新；幂等键绑定用户与请求；订单和地址存快照。满 99 元免运费，否则 8 元；订单 15 分钟超时，30 秒轮询关闭并在查询时补偿。优惠券每用户限领一次，创建订单占用、支付核销、关闭释放；退款不退优惠券。

MVP 售后为整单、每订单一次申请。未发货审批通过恢复库存；已发货退款不自动回库，退货由人工确认。审批仅改变演示记录，不执行资金转账。商品删除为下架，已有 SKU 不删除以保留引用；分类有商品时不能删除；已领取优惠券不可修改。

微信请求不直接使用 PATCH：客户端通过 POST + X-HTTP-Method-Override: PATCH，服务端仅允许这个固定转换；其他鉴权/校验不变。后台直接使用 PATCH。

真实结果和剩余验收限制见 docs/PROGRESS.md 与 docs/ACCEPTANCE.md。
