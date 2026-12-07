# 第一阶段任务：工程搭建与小程序首页

请先阅读 `docs/PRD.md` 和根目录 `AGENTS.md`。

只执行以下工作：

1. 检查当前机器 Node、pnpm、Git 是否可用；如不可用，说明安装方式，不擅自修改全局环境。
2. 制定兼容版本方案与目录结构，然后初始化 pnpm workspace。
3. 初始化 `apps/miniapp`：uni-app + Vue3 + TypeScript，Pinia，SCSS；在仓库中配置基本 ESLint/Prettier。其余 `apps/admin`、`apps/server` 只规划或放置说明，不必在本阶段实现业务。
4. 写入主包四个 tab 页面占位：首页/分类/购物车/我的；配置 `pages.json` 和必要图标占位。保证微信小程序编译配置正确。
5. 设计 tokens（颜色 #244B43、#F7F6F2、#D9A86C、#242424；rpx 间距/圆角）；制作统一页头、分类入口、ProductCard、首页 Banner/精选商品区；初期允许本地假数据和占位图片，避免依赖未知网络图片。
6. 封装基本 TypeScript 商品类型和 mock 商品数据。首页需有 loading/empty/error 的扩展结构，不要求后端已经可用。
7. 编写 README：在 Mac 上安装依赖、开发模式编译到微信小程序、用微信开发者工具打开构建输出目录、常见报错排查。
8. 运行可执行的 lint/typecheck/build；如缺少依赖或运行环境，说明实际受阻原因；在 `docs/PROGRESS.md` 中记录真实结果。

**停止条件**：只做到项目可构建、四个 Tab 页及符合设计风格的首页；不要接着开发 SKU、购物车交易、订单、后台或服务器。

**输出格式**：开工前简述计划与文件结构；完成后说明文件变更、命令、结果与后续建议。
