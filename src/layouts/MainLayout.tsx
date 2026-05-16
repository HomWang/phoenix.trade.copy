import { Layout } from "antd";
import { ReactNode } from "react";
import { Outlet } from "react-router-dom";
import Header from "@/components/business/Header";
import BottomNavBar from "@/components/business/BottomNavBar";

const { Content, Footer } = Layout;

interface MainLayoutProps {
  children?: ReactNode;
}

/**
 * 主布局 - 适用于一般页面
 * 包含 Header + Content + Footer + BottomNavBar (移动端)
 */
export default function MainLayout({ children }: MainLayoutProps) {
  return (
    <Layout className="min-h-screen">
      <Layout.Header
        className="sticky top-0 z-50 flex items-center px-4! shadow-sm"
        style={{
          backgroundColor: "#181a20",
          height: "64px",
          lineHeight: "64px",
        }}
      >
        <Header />
      </Layout.Header>

      <Content className="bg-bg-primary md:pb-0">
        {children || <Outlet />}
      </Content>

      <Footer
        className="bg-bg-primary! mt-1 mb-15 text-center sm:my-0"
        style={{
          color: "#848e9c",
          padding: "24px 50px",
        }}
      >
        Bestrader ©{new Date().getFullYear()} Created by Your Team
      </Footer>

      {/* 移动端底部导航栏 */}
      <BottomNavBar />
    </Layout>
  );
}
