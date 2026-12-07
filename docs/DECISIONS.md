# 决策记录

- 在当前可写工作区 outputs/morishop 创建工程，保留下载的交接包。
- 本轮范围 S1，后续交易功能不实现。
- 所有金额以整数分存储。共享包仅包含平台无关代码。
- 编译器选 npm vue3 标签并锁定全部 DCloud 包相同版本；Vite 按其 peerDependencies 使用 5.2.8，Vue 3.4.21。该标签为 alpha，后续升级需重新构建验证。
- AppID 为 touristappid，仅供本地导入；真机前填写自己的 AppID。

- 默认 npmmirror 尚未同步选定 DCloud 版本，改用官方 npm registry 安装，不修改全局配置。

## 全项目推进

- 用户授权从工程搭建推进至完整 PRD MVP，按 S2—S6 实现，不再沿用 S1 停止条件。
- Express 5 捕获异步异常；Prisma 6.19.0，所有依赖锁定并检查 Node/Vue 兼容。
- 开发测试库独立于用户已有数据库；Docker 服务未启动，使用工作区新建的 MySQL 9.6 实例实际验证。目标仍为 MySQL 8，交付 compose 配置但不假称已验证8。
- 不启用独立分包；七个普通业务分包共14页，主包四Tab。
- 固定运费规则及整单一次售后在 README 说明；退款不返优惠券，已发货不自动回库。
- 小程序 PATCH 通过受限 POST 方法标记转换，符合微信请求能力。
- 不自动 Git commit/push，不进行发布。
