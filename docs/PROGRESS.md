# S1 进度

日期：2026-11-14。

## 已完成

pnpm workspace、Git 初始化（未提交）、锁文件、shared 类型/订单枚举/响应约定、统一 tokens、uni-app 四个 Tab、首页 Banner/分类入口/商品卡片、分类筛选、Pinia 分类状态、本地 mock 和几何占位图、loading/empty/error 重试结构。后台和服务端仅说明。新增 ARCHITECTURE、DECISIONS、PLAN、README。

## 实际验证

- Node v22.22.1、pnpm 12.4.2、Git 2.55.0 可用。
- 默认镜像缺包，官方源安装成功；项目 .npmrc 固定官方源，未改全局环境。
- pnpm 12 安装脚本策略已配置：允许 esbuild/vue-demi，禁用 core-js 提示脚本。
- 初次构建发现空 App 脚本和 SCSS 相对路径问题，修复后复验通过。
- `pnpm run lint`：通过，无警告。
- `pnpm run typecheck`：通过。
- `pnpm run build`：微信小程序生产构建通过。
- `pnpm run format:check`：通过。
- `pnpm peers check`：无冲突。
- 四个 Tab、图标引用及微信输出 JS/WXML/JSON：通过。无单独样式的页面无需 WXSS。

## 限制与下一步

未执行微信开发者工具交互、视觉或真机验收。manifest 使用 touristappid；编译器提示未配置应用 AppID，uni 统计不可用，不影响编译。编译器采用锁定 vue3 alpha 版本，升级需重新验证。

下一步用自有 AppID 导入 apps/miniapp/dist/build/mp-weixin，检查四个 Tab、分类入口与安全区。S1 确认后再开发 S2 的商品详情、SKU、购物车。当前未实现后台、API、登录、订单或支付；没有性能测量数据。

# S2—S6 完整 MVP 交付记录

日期：2026-11-14。

## 实现

- S2：搜索历史、分页列表/价格排序、商品详情、规格/数量、购物车勾选结算。
- S3：Express 5 + Zod + Prisma/MySQL；微信凭证交换与开发登录；数据库会话；购物车持久化；共享 DTO。
- S4：地址 CRUD、默认地址、服务端报价、优惠券、订单/地址快照、事务库存预留、请求绑定幂等、支付成功/失败/取消、取消/超时释放、订单筛选/详情/收货。
- S5：管理员登录、工作台、商品/SKU/库存、分类、订单发货、售后审批、优惠券、用户列表、Banner；后台路由懒加载。
- S6：15 项真实数据库测试、初始化迁移、演示种子、MySQL 8 compose、环境变量示例、README/架构/验收文档、源码包。未执行 Git commit/push 或部署。

## 本次真实执行结果

- pnpm install：依赖完成；Prisma 官方下载域名无法解析，使用同版本镜像生成引擎和客户端。
- 隔离 MySQL 9.6：工作区独立数据目录与33316端口；没有操作用户已有数据库。Docker daemon 未启动，MySQL 8 compose 未实际运行。
- Prisma db push：测试库成功；migrate deploy：独立演示库初始迁移成功；seed：4 商品/8 SKU/3分类/1券/1 Banner/管理员初始化成功。
- pnpm run test：15/15 通过。覆盖金额/SKU、权限、拒绝客户端报价、购物车、重复与并发下单、取消、优惠券、支付三结果及幂等、发货收货、售后幂等、超时、生产禁用模拟、过期令牌、微信方法转换、后台管理与公开目录联通。
- pnpm run lint：通过，无错误与警告。
- pnpm run typecheck：小程序/后台/API 全通过。
- pnpm run build：微信小程序、后台、API 全通过。
- pnpm run format:check：通过。
- pnpm peers check：无 peer 冲突。
- 编译 API 实际启动成功；后台 Vite 实际启动成功。自动浏览器两次连接超时，未做视觉/点击验收。
- 微信构建产物：4 主包 + 7 普通分包中的14页 = 18页。文件原始大小合计126314字节，排除分包后主包104202字节；不是微信上传压缩包大小。未发现 Prisma/Node crypto/WECHAT_SECRET 引用。
- 后台最大 JS 块407.95 kB，gzip132.49 kB；框架块96.49 kB。此为本次 Vite 构建结果，不代表真实网络或真机性能。

## 仍需环境验收

微信开发者工具/真机尚未验收；实际微信登录需要用户凭证和合法域名。manifest 使用 touristappid，uni 统计不可用提示仍存在。MySQL8需在 Docker环境复验。后台视觉和点击验收因浏览器连接超时未完成。真实微信支付和真实退款不属于 MVP，本项目不可冒充真实收款服务。详见 ACCEPTANCE.md。

- 补充开发模式验证：`VITE_ENABLE_MOCK=true pnpm run dev:mp-weixin` 编译成功，输出 dist/dev/mp-weixin；随后关闭 watcher。

# S7 加载与渲染优化

日期：2026-12-01。

## 实现

- 请求层：`services/request.ts` 增加 GET 读缓存（默认 30s TTL）、在途请求合并（同一 key 复用 Promise）、写操作全量失效读缓存；保留 PATCH 方法覆盖与 401 跳登录。
- 序号隔离：`composables/usePage.ts` 的 `run()` 改为返回"最后一次加载"的结果，过期响应直接丢弃，快速切换筛选不再被慢请求覆盖。
- 分页治理：新增 `composables/usePagedList.ts`，统一游标分页、分页互斥、结束状态、按 id 去重与 reset 失效。
- 虚拟列表：新增 `components/VirtualGrid.vue`，双列、可视区计算 + 上下缓冲行、绝对定位行 + 占位高度撑滚动条、触底预取；列表页接入并补充分类/排序筛选。
- 骨架屏：新增 `components/SkeletonGrid.vue`，首页与列表页首屏使用；商品图继续使用 `image lazy-load`。
- 加载优化：`pages.json` 增加 `preloadRule`（首页 Wi-Fi 预载 product/search 分包等 4 条规则）；`manifest.json` 增加 `lazyCodeLoading: requiredComponents`。
- 首屏聚合：服务端新增 `GET /api/v1/home`，一次返回分类 + Banner + 首批商品（游标分页），首页由 2 次串行请求降为 1 次。
- 状态管理：新增 `stores/user.ts`（token、资料同步、登出）与 `stores/cart.ts`（勾选、合计、连点保护、Tab 角标），购物车/我的/登录页改为读 store。
- 订单倒计时：新增 `composables/useCountdown.ts`，按服务端 `expireAt` 展示剩余时间，到点回查服务端状态。
- 后台：订单列表增加状态筛选（服务端支持 `status` 查询参数）、发货/售后审批/删除/下架增加二次确认与成功反馈。
- 压测数据：新增 `prisma/seed-bulk.ts` 与 `pnpm run db:seed:bulk`，默认造 600 商品 / 1200 SKU 用于观察虚拟列表表现。

## 本次实际执行结果

- `pnpm install`：完成；Prisma 客户端 postinstall 首次失败，改用 `PRISMA_ENGINES_MIRROR` 执行 `pnpm run db:generate` 后生成成功。
- `pnpm run lint`：通过。
- `pnpm run typecheck`：miniapp（vue-tsc）/ admin / server 全部通过。
- `pnpm run build`：微信小程序、管理后台、API 全部成功。
- 微信产物核对：app.json 中 4 个主包页面 + 7 个分包 14 页；`preloadRule` 4 条、`lazyCodeLoading` 已写入构建产物。
- 产物体积（文件原始大小合计，非微信上传压缩包）：总 139598 字节，主包 114873 字节。

## 未验证

- 未在微信开发者工具/真机验证虚拟列表滚动帧率、骨架屏观感与分包预下载日志；未做真机流量与首屏耗时测量，因此不对外给百分比结论。
- 未连接数据库执行 seed-bulk 与接口联调（本机未启动 MySQL）。
