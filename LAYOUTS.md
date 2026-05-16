# Layout 布局系统

项目已经建立了完整的交易所风格布局系统，支持多种页面布局模式。

## 📐 可用布局

### 1. MainLayout - 主布局
**适用场景**: 一般内容页面、介绍页、文档页等

**特点**:
- 顶部固定 Header（包含 Logo、搜索、语言切换、主题切换、钱包连接）
- 内容区域居中，最大宽度 1280px
- 底部 Footer 版权信息

**使用示例**:
```tsx
import { MainLayout } from '@/layouts';

function MyPage() {
  return <MainLayout><YourContent /></MainLayout>;
}
```

---

### 2. ExchangeLayout - 交易所布局
**适用场景**: 行情页、资产管理、交易信号等功能页面

**特点**:
- 顶部固定工具栏
- 左侧可折叠导航菜单（包含交易、行情、闪兑、资产等入口）
- 内容区域充分利用空间
- 响应式设计，移动端自动适配

**导航菜单项**:
- 📈 交易
- 📊 行情
- 🔄 闪兑
- 💰 资产
- 📋 投资组合
- 📡 交易信号
- 🎯 应用中心

**使用示例**:
```tsx
import { ExchangeLayout } from '@/layouts';

function MarketsPage() {
  return <ExchangeLayout><MarketsContent /></ExchangeLayout>;
}
```

---

### 3. TradingLayout - 交易视图布局
**适用场景**: K线图交易页面、深度图分析等需要最大化空间的页面

**特点**:
- 顶部极简工具栏（暗色主题）
- 全屏内容区域，无内边距
- 最大化图表和交易面板显示空间
- 适合高信息密度的交易界面

**使用示例**:
```tsx
import { TradingLayout } from '@/layouts';

function ExchangePage() {
  return <TradingLayout><TradingView /></TradingLayout>;
}
```

---

### 4. BlankLayout - 空白布局
**适用场景**: 登录页、注册页、404页面等不需要导航的独立页面

**特点**:
- 完全空白，无任何组件
- 全屏自由发挥
- 适合特殊设计需求

**使用示例**:
```tsx
import { BlankLayout } from '@/layouts';

function LoginPage() {
  return <BlankLayout><LoginForm /></BlankLayout>;
}
```

---

## 🎨 交易所页面设计

### Exchange Page (交易页面)
采用经典的交易所布局：

```
┌─────────────────────────────────────────────────┐
│  Header (Logo + 钱包连接)                        │
├────────────────────────┬────────────────────────┤
│                        │                        │
│   K线图/深度图         │   交易面板             │
│   (可切换时间周期)      │   - 买入/卖出         │
│                        │   - 限价/市价         │
│                        │   - 数量/金额         │
│                        │                        │
├────────────────────────┴────────────────────────┤
│  订单区域 (当前委托/历史成交/资金流水)           │
└─────────────────────────────────────────────────┘
```

### Markets Page (行情页面)
展示市场概览和交易对列表：

```
┌─────────────────────────────────────────────────┐
│  统计卡片 (交易量/市值/BTC占比/活跃交易对)       │
├─────────────────────────────────────────────────┤
│  交易对列表表格                                  │
│  - 交易对                                       │
│  - 最新价格                                     │
│  - 24h涨跌                                      │
│  - 24h成交量                                    │
│  - 市值                                         │
└─────────────────────────────────────────────────┘
```

---

## 🚀 在 App.tsx 中使用

```tsx
import { Routes, Route } from 'react-router-dom';
import { MainLayout, ExchangeLayout, TradingLayout, BlankLayout } from './layouts';

export default function App() {
  return (
    <Routes>
      {/* 主布局页面 */}
      <Route path="/" element={<MainLayout><Home /></MainLayout>} />
      <Route path="/about" element={<MainLayout><About /></MainLayout>} />
      
      {/* 交易所布局页面 */}
      <Route path="/markets" element={<ExchangeLayout><Markets /></ExchangeLayout>} />
      <Route path="/assets" element={<ExchangeLayout><Assets /></ExchangeLayout>} />
      
      {/* 交易视图布局 */}
      <Route path="/exchange" element={<TradingLayout><Exchange /></TradingLayout>} />
      
      {/* 空白布局 */}
      <Route path="/login" element={<BlankLayout><Login /></BlankLayout>} />
    </Routes>
  );
}
```

---

## 💡 设计理念

所有布局遵循以下设计原则：

1. **一致性**: 统一的 Header 组件，保持全站体验一致
2. **响应式**: 自动适配桌面、平板、手机等不同设备
3. **主题支持**: 集成深色/浅色主题切换
4. **国际化**: 支持多语言切换
5. **Web3 集成**: 内置钱包连接功能
6. **可扩展**: 轻松添加新的布局类型

---

## 🎯 推荐使用场景

| 页面类型 | 推荐布局 |
|---------|---------|
| 首页/关于 | MainLayout |
| 行情列表 | ExchangeLayout |
| 资产管理 | ExchangeLayout |
| K线交易 | TradingLayout |
| 登录注册 | BlankLayout |
| 404页面 | BlankLayout |
| 用户设置 | ExchangeLayout |
| 帮助文档 | MainLayout |
