import { Layout } from "antd";
import { ReactNode } from "react";
import { Outlet } from "react-router-dom";
import Header from "@/components/business/Header";
import BottomNavBar from "@/components/business/BottomNavBar";

interface TradingLayoutProps {
  children?: ReactNode;
}

/**
 * 交易视图布局 - 全屏无边距
 * 适用于 K线图、深度图等需要最大化空间的交易界面
 */
export default function TradingLayout({ children }: TradingLayoutProps) {
  return (
    <Layout className="min-h-screen">
      {/* 顶部固定工具栏 */}
      <Layout.Header
        className="sticky top-0 z-50 flex h-14 items-center px-4 leading-none"
        style={{
          backgroundColor: "#141414",
          borderBottom: "1px solid #303030",
        }}
      >
        <Header />
      </Layout.Header>

      {/* 全屏内容区 - 无内边距 */}
      <Layout.Content
        style={{ backgroundColor: "#000000" }}
        className="pb-16 md:pb-0"
      >
        {children || <Outlet />}
      </Layout.Content>

      {/* 移动端底部导航栏 */}
      <BottomNavBar />
    </Layout>
  );
}
