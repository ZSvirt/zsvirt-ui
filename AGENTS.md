# ZSvirt UI 仓库指南

## 从 `zstack-ui-next` 同步 ZSV 功能

- 上游取 `zstack-ui-next` 的 ZSV 代码。同步前确认上游分支、标签或提交，按功能核对差异，并在 PR 中记录来源和涉及的本仓库模块。
- 上游的 `packages/products/zsv` 与本仓库的 `zsphere/` 目录布局不同。按功能定位到 `zsphere/apps/`、`zsphere/shared/` 和 `zsphere/bff/`，核对入口、路由、权限、API/BFF 契约和工作区依赖。上游的共用模块只同步该功能在 ZSV 中实际使用的部分。
- `packages/i18n` 只维护 ZSV 的 `en-US.json` 和 `zh-CN.json`，位于 `src/zstack/zsv/locale/`。同步 UI 文案时补齐两份字典，沿用现有消息 ID 约定，并保留插值和 ICU 格式。普通构建打包两份字典，English Only 构建只打包 `en-US.json`。
- `@zstack/alova-instance` 仍用于 core-shell 的资源加载和镜像、安装包等上传流程。同步相关功能时核对请求路径、响应处理和上传行为。
- `@zstack/auth` 提供 core-shell 的 `AuthProvider` 和共享组件的权限判断，并由 `@zstack/unifie` 重导出。同步涉及鉴权的界面时核对权限键和权限数据来源。若要移除上述任一包，先迁移其调用方和工作区依赖，再验证相关功能。
- 验证覆盖同步功能的实际入口及受影响的共享模块。涉及翻译加载或打包时，同时验证普通构建和 English Only 模式。
