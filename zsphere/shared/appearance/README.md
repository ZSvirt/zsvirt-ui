# ZSV 动态暗色

`@zstack/zsphere-appearance` 管理个人显示偏好和 Dark Reader 4.9.131 Dynamic Theme。Host 是同一文档内的唯一初始化入口，普通 Remote 消费快照。不要同时启用原生 `body.dark` 或使用整页 CSS invert。

## 接入与责任

- Host：`apps/core-shell/src/utils/appearance-platform.ts` 在启动时读取平台主题色，应用既有 `public/color/light` 品牌 JSON，并初始化 `appearance`。JSON 直接打包，避免异步色板覆盖当前颜色。
- 个人设置：用户菜单 → 修改密码下方的主题模式，直接选择浅色、深色或跟随系统并保存，不关闭菜单。选项与语言切换保持相同的常规字重和配色：选中为 neutral-700、未选为 neutral-500，悬浮使用主题色。`mode` 为 system/light/dark，默认跟随系统；不再读取平台 `themeMode` 决定个人模式。平台主题色和个人设置分别保存。
- 开源版范围：个人中心使用单行主题区域，左侧为固定调色板图标和“主题模式”，右侧为三种模式快捷选项。整行 hover 高亮，点击标题或中间空白区域打开600px“设置主题模式”弹窗；右侧选项只保存模式，不打开弹窗。弹窗包含三种模式卡片、柔和/标准/清晰/自定义效果、亮度/对比度/灰度调节。不提供独立主题外观菜单或页面。品牌、标题及主题色继续使用 ZSvirt 静态默认配置。
- 持久化：使用 `zsv:appearance-preferences:v2` 保存 `mode`、`preset` 和显示参数，不读取或迁移旧v1。切换快捷模式只修改 `mode`，保留预设和参数；首次使用默认为跟随系统、标准效果，亮度/对比度为100、灰度/暖色为0。自定义参数等于标准时，仍保存自定义选择。保存失败时显示错误并保留原选中模式。跟随系统时，系统明暗变化只更新有效模式，不改写用户的模式选择。
- 品牌色：浅色基础变量仍来自平台选择的 light 品牌 JSON；深色的品牌文字、低阶背景/边框采用同品牌 dark JSON 色阶，主按钮和导航实色以原色为基准。暗黑模式下所有品牌角色一起参与灰度，由 Host 对私有色阶处理一次，不改写公共浅色变量、不叠加整页滤镜；明亮模式恢复原色。亮度、对比度、暖色仍不影响品牌角色，普通中性及状态色继续由 Dark Reader 转换。`common.less` 的 body 不得重定义品牌默认色，否则会遮蔽根节点发布的主题变量。
- 状态：弹窗打开即建立个人预览，修改立即预览，确定后保存；取消、关闭、Esc和卸载清理预览。其他标签页写入时保留草稿并提示冲突，取消采用最新已保存设置，确定保存当前草稿；无效存储数据暴露诊断并保留当前状态。恢复默认仅将弹窗效果草稿改为标准，不改变模式或提前保存；标准效果时按钮使用浅主题色禁用，并提供提示及not-allowed光标。
- 控制台：`connectAppearanceWindow` 与 `receiveAppearanceFromOpener` 仅传显示配置，验证 origin、source 和递增序号；子窗口不持久化 Host 的个人设置。noVNC/WMKS 客户机像素保真。
- Canvas：`adjustColorForAppearance` 只调整明确给定的原始颜色，不解析任意 CSS。G6 更新已有 shape，xterm 更新已有实例 theme，不重建图或连接。

`appearance.getSnapshot` / `subscribe` 可直接用于 `useSyncExternalStore`。快照包含 effective、theme、status、errorCode；status=active 代表基础激活探针通过，不代表所有页面转换完整。

## 引擎约束

每次 `enable` 必须传同一份完整 `DYNAMIC_THEME_FIXES`。4.9.131 在第二参数为 null 时会跳过颜色增量更新的 palette 重算；仅检查 isEnabled 无法发现这个问题。已有显示参数仍用于存储解析、跨窗口同步与颜色计算，参数范围由运行时统一校验并供设置控件映射0–100输入；验证同步参数增量时应检查已存在的普通状态色发生变化。实际灰度上限为 30%，不应要求 RGB 三通道完全相等。

资源请求仅允许同源或 Host 构建时声明的 MF 资源来源，不附加业务 token，不绕过 CORS。失败通过 errorCode 和脱敏诊断暴露。`zsv-appearance-apply` Performance measure 记录最近一次基础激活耗时，不代表整页加载耗时。

所有 ZSV Rsbuild 应用通过 `html.crossorigin: anonymous` 加载异步资源，MF 的 `resource-cors` 插件对预加载资源使用相同策略。这样跨端口 Remote CSS 可通过浏览器 CSSOM 分析；资源服务器必须提供匹配的 CORS 响应头。Dark Reader 4.9.131 会在内部拒绝对跨源本地端口的额外抓取，不能假设 `setFetchMethod` 能绕过这一限制，也不能用私有插件接口跳过安全校验。

平台颜色由 Host 的 `html:root` 样式表发布，禁止重新向 body inline style 写入旧 token；根选择器的特异性用于防止后加载 Remote 的根级默认色表覆盖品牌。子节点自身声明会优先于继承的根变量，不能用根选择器提高特异性来掩盖 body 上的重复品牌定义。

品牌保护通过公共 `DynamicThemeFix.css` 接口实现，其内部集中适配 Dark Reader 4.9.131 的 `--darkreader-bg/text/border/bgimg` 派生变量。实色引用 `--zsv-brand-color-*` / `--zsv-brand-rgb-color-*`，文字和低阶背景引用 `--zsv-brand-dark-*`；Host 订阅主题及有效灰度，复用 `adjustColorForAppearance` 发布仅含灰度的私有色阶，平台色切换、系统模式切换与偏好同步即时生效。修正样式不再被引擎二次转换。灰度权重与固定版本的 [颜色矩阵](https://github.com/darkreader/darkreader/blob/v4.9.131/src/generators/utils/matrix.ts) 一致。升级 Dark Reader 时必须复核 [变量转换源码](https://github.com/darkreader/darkreader/blob/main/src/inject/dynamic-theme/variables.ts)，并实际检查按钮、深色品牌文字、低阶选中底、RGB 阴影以及普通状态色的灰度增量，不能只检查 API 调用参数。

Host 发布 `data-zsv-appearance-brand` 后才启用品牌修正，避免未发布私有色阶的独立控制台引用不存在的变量。逆色白字单独保留，避免原色实心背景上的文字随亮度降低而变暗；这不表示现有所有品牌色在所有滤镜组合下都达到统一对比度标准。

个人中心各菜单行的深色 hover 和键盘高亮保持一致，使用引擎转换后的 neutral-400 并通过相对 `oklch()` 去除色度，生成随显示参数变化的中性灰；浅色继续使用 neutral-100。规则限定在 `data-personal-menu`，排除禁用项。主题行由 `data-appearance-menu` 容器统一绘制背景，内部设置入口保持透明，快捷选项不单独绘制背景。不替换全局中性色，不指定固定暗色 RGB 值，也不单独修改语言或主题选项的字重。

Modal / Drawer 的公共遮罩有 `data-overlay-mask` 标记。Dark Reader 4.9.131 会将 Tailwind 的 `color-mix(... transparent)` 转成不透明颜色，因此 Host 暗色修正仅将该遮罩背景固定为 `rgba(0,0,0,0.3)`；不改整层 opacity，不跳过弹窗内容，不改变原本使用 rgba 的 AntD 遮罩。升级引擎或公共遮罩组件时要检查实际 computed background 的 alpha。

相关官方机制：[MF 资源加载 hooks](https://module-federation.io/guide/runtime/runtime-hooks)、[Rspack crossOriginLoading](https://rspack.rs/config/output#outputcrossoriginloading)。

## 检查

```bash
pnpm nx run @zstack/zsphere-appearance:type-check
pnpm nx run @zstack/zsphere-appearance:test
pnpm nx run @zstack/zsphere-appearance:build
```

运行时回归覆盖预设与参数一致性、自定义选择保存、预览撤销及跨标签页冲突、系统跟随、个人模式保存与重新初始化、快速切换、存储失败、无效数据、控制台会话隔离、站点锁、参数同步增量、Canvas色值、跨域窗口来源和序号。个人菜单测试覆盖三种模式、系统明暗变化、参数保留、键盘选择、保存失败和设置入口。弹窗测试覆盖四档效果、有效模式对应的效果区、数值边界、禁用恢复默认、取消/关闭/Esc焦点归还和存储失败重试。模式卡片缩略图采用固定示意配色，周围界面正常参与Dark Reader转换。浏览器仍需检查实际业务页面、浮层、模式切换与刷新、颜色可读性及真实终端连接。

Dark Reader 使用 MIT 许可证，版本升级应核对官方发布包、保留其许可声明，并重新验证参数增量更新、资源策略和图表/控制台边界。
