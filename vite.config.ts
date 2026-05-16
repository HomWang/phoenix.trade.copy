import react from "@vitejs/plugin-react";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";
import { defineConfig } from "vite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export default defineConfig({
  plugins: [
    react({
      babel: {
        plugins:
          process.env.NODE_ENV === "development"
            ? [
                // 开发模式下添加组件路径标记
                function () {
                  return {
                    visitor: {
                      JSXOpeningElement(path: any, state: any) {
                        // 获取文件路径
                        const filename = state.file.opts.filename;
                        if (!filename || filename.includes("node_modules"))
                          return;

                        const relativePath = filename
                          .replace(/.*\/src\//, "")
                          .replace(/\\/g, "/");

                        // 检查是否已有 data-component-path 属性
                        const hasPath = path.node.attributes.some(
                          (attr: any) =>
                            attr.name &&
                            attr.name.name === "data-component-path"
                        );

                        if (hasPath) return;

                        // 添加 data-component-path 属性
                        path.node.attributes.push({
                          type: "JSXAttribute",
                          name: {
                            type: "JSXIdentifier",
                            name: "data-component-path",
                          },
                          value: {
                            type: "StringLiteral",
                            value: relativePath,
                          },
                        });
                      },
                    },
                  };
                },
              ]
            : [],
      },
    }),
  ],
  resolve: {
    alias: {
      "@": resolve(__dirname, "./src"),
    },
  },
  esbuild: {
    drop: process.env.NODE_ENV === "production" ? ["console", "debugger"] : [],
  },
});
