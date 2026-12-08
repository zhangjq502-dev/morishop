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

准备 Node.js 22、pnpm 12.4.2、Docker Desktop 和微信开发者工具。以下命令在项目根目录执行，已下载源码的读者可从 `pnpm install` 开始。

```sh
git clone https://github.com/zhangjq502-dev/morishop.git
cd morishop
pnpm install
cp .env.example .env
cp apps/server/.env.example apps/server/.env
cp apps/miniapp/.env.example apps/miniapp/.env
```

### 1. 配置本地环境

| 文件                | 需要确认的值                                                                                                                                                                                                                                           |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 根目录 `.env`       | 设置本地专用的 `MYSQL_ROOT_PASSWORD` 和 `MYSQL_PASSWORD`。                                                                                                                                                                                             |
| `apps/server/.env`  | `DATABASE_URL` 使用 `mysql://morishop:<应用密码>@127.0.0.1:3307/morishop`，应用密码与根目录的 `MYSQL_PASSWORD` 一致。连接串中的特殊字符需进行 URL 编码。设置至少 12 位的 `ADMIN_PASSWORD`，保留演示配置 `NODE_ENV=development` 和 `ENABLE_MOCK=true`。 |
| `apps/miniapp/.env` | 保留模板里的 `VITE_API_URL=http://127.0.0.1:3000/api/v1` 和 `VITE_ENABLE_MOCK=true`，用于同一台电脑上的模拟器演示。                                                                                                                                    |

本地密码和真实微信登录凭证只放在本机环境文件中。使用已有的独立 MySQL 时，可跳过 Docker 步骤，并把 `DATABASE_URL` 改为对应实例。

### 2. 启动数据库并导入演示商品

打开 Docker Desktop，等引擎运行后执行：

```sh
docker compose up -d --wait &&
pnpm run db:generate &&
pnpm --filter @morishop/server exec prisma migrate deploy &&
pnpm run db:seed
```

这四步依次启动 MySQL、生成 Prisma 客户端、执行数据库迁移和写入演示商品。看到「演示数据就绪」后继续下一步。已有本地配置时，平时启动可以直接用 `docker compose up -d --wait` 和下一节的开发命令。拉取包含数据库变更的版本后，重新生成客户端并执行迁移。演示种子仅在需要导入演示数据时执行。

如果仅 Prisma 官方引擎下载失败，可以用下面的命令替代上面的客户端生成步骤，然后继续执行迁移和种子脚本：

```sh
PRISMA_ENGINES_MIRROR=https://registry.npmmirror.com/-/binary/prisma pnpm run db:generate
```

### 3. 启动 API 和微信小程序

在项目根目录打开两个终端，每个终端运行一条命令。后台页面需要时再开第三个终端。

| 用途       | 命令                     | 就绪后                                                                                                                           |
| ---------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| API        | `pnpm run dev:server`    | 终端显示 `MoriShop API`，端口为 `3000`。                                                                                         |
| 微信小程序 | `pnpm run dev:mp-weixin` | 终端显示 `Build complete. Watching for changes...`，开发编译已完成。                                                             |
| 管理后台   | `pnpm run dev:admin`     | 打开 [本地管理后台](http://127.0.0.1:5173)，账号为 `admin`，密码为配置的 `ADMIN_PASSWORD`。`ADMIN_ORIGIN` 应与实际后台地址一致。 |

在微信开发者工具中导入 `apps/miniapp/dist/dev/mp-weixin`，选择小程序模式并点击「编译」。使用自己的小程序 AppID 时，将它配置在 `apps/miniapp/src/manifest.json`。同机模拟器调试本地 API 时，可在开发者工具的本地设置中关闭合法域名校验。真机要使用手机可访问的 HTTPS API 和微信配置的合法域名。

### 首页有界面但没有商品

小程序编译完成后，首页的静态内容可以先显示。商品来自 API 对 MySQL 的查询。先在电脑浏览器或新终端检查两个接口：

```sh
curl -fsS http://127.0.0.1:3000/api/v1/health
curl -fsS http://127.0.0.1:3000/api/v1/home
```

- `health` 连不上时，检查运行 `pnpm run dev:server` 的终端。确认后端已启动、仍在运行，并监听 `3000` 端口。
- `health` 成功而 `home` 报错时，用 `docker compose ps` 检查 MySQL 是否健康。再看后端终端的 Prisma 报错，核对 `apps/server/.env` 的 `DATABASE_URL` 和迁移是否成功。
- `home` 成功但 `data.products.items` 为空时，确认已经在同一个开发数据库执行 `pnpm run db:seed`。
- `home` 已返回商品时，回到模拟器点错误提示下方的重试按钮或重新编译。若仍失败，在开发者工具的 Network 或 Console 查看实际请求地址和错误，核对 `VITE_API_URL` 与合法域名设置。修改小程序的 `.env` 后需重启编译进程。

## 微信登录与模拟支付

1. 在 `apps/miniapp/src/manifest.json` 的 `mp-weixin.appid` 中填写自己的小程序 AppID，并确保微信开发者工具使用同一个 AppID 和有权限的微信账号。
2. 在 `apps/server/.env` 的 `WECHAT_APPID` 和 `WECHAT_SECRET` 中填入同一小程序的 AppID 和 AppSecret，重启 API 与小程序编译。
3. 在模拟器打开「我的 → 微信登录」。小程序通过 `uni.login` 获取一次性 code，服务端向微信换取 openid 后签发店铺会话。

小程序的 `VITE_ENABLE_MOCK=true` 和服务端的 `ENABLE_MOCK=true` 仅用于开发环境的模拟支付。生产构建隐藏模拟支付，生产 API 禁止启用模拟开关。真实支付接口预留并返回 501。

## 验收路径

1. seed 后首页/分类展示 4 个演示商品，每个商品 2 个规格。
2. 登录 → 领新人券 → 商品详情选择规格 → 加入购物车。
3. 添加收货地址 → 勾选购物车 → 服务端报价 → 选择券 → 提交订单。
4. 订单详情模拟成功、失败、取消支付；支付结果页查询服务端状态。
5. 后台订单管理填写物流 → 发货；小程序确认收货。
6. 小程序申请售后 → 后台审批 → 查看演示退款结果。
7. 后台可维护商品/SKU库存、分类、优惠券和 Banner；用户列表为只读。

演示商品使用项目自带的商品图；新增商品可用 `/static/product-1.png` 等现有资源，或配置小程序允许的 HTTPS 图片。Banner 链接使用已注册的小程序页面路径。搜索和价格排序支持游标分页；分类页为首批预览，点击“查看分类全部商品”进入分页列表。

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
