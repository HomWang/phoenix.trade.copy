/** @type {import("prettier").Config} */
module.exports = {
  semi: true,
  trailingComma: "es5",
  singleQuote: false,
  printWidth: 80,
  tabWidth: 2,
  useTabs: false,
  endOfLine: "lf",
  arrowParens: "avoid",
  jsxSingleQuote: false,
  plugins: ["prettier-plugin-tailwindcss"], // 如果使用 Tailwind CSS，可以添加此插件
};