import react from "@vitejs/plugin-react-swc";
import svgr from "vite-plugin-svgr";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // 插件需与 vite.config.ts 的构建环境保持一致:
  // 组件树渲染 @zstack/icon 图标依赖 .svg?react 的 svgr 转换,
  // 缺失时 SVG 被内联成 dataURL 字符串,React 以其为元素名创建节点,jsdom 直接抛
  // InvalidCharacterError(did not match the Name production)
  plugins: [react(), svgr()],
  // Configure Vitest (https://vitest.dev/config/)
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: "./vitest.setup.ts",
  },
});
