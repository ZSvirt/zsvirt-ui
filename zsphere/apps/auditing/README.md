# Rsbuild Project

## Setup

Install the dependencies:

```bash
pnpm install
```

## Get Started

Start the dev server:

```bash
pnpm dev
```

Build the app for production:

```bash
pnpm build
```

Preview the production build locally:

```bash
pnpm preview
```

## 事件时间范围

资源详情事件与主审计列表共用时间筛选。列表和工具栏分别异步获取服务器时间；初始化时替换已有起止时间条件，确保请求中的 `startTime`、`endTime` 各只有一项，避免旧范围覆盖自定义范围。其他条件（如资源 UUID、审计类型）保持不变。

回归覆盖两种时间响应顺序，以及自定义范围确认后刷新：

```bash
pnpm nx run zsv-auditing:test -- src/list/list.test.tsx
pnpm nx run zsv-auditing:type-check
pnpm nx run zsv-auditing:build
```
