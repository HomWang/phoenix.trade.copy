import Header from "@/components/business/Header";
import BottomNavBar from "@/components/business/BottomNavBar";
import {
  AppstoreOutlined,
  BarChartOutlined,
  DashboardOutlined,
  LineChartOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  RiseOutlined,
  SwapOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import { Button, Layout, Menu } from "antd";
import { ReactNode, useState } from "react";
import { useLocation, useNavigate, Outlet } from "react-router-dom";
import { useTranslation } from "react-i18next";

const { Sider, Content } = Layout;

interface ExchangeLayoutProps {
  children?: ReactNode;
}

/**
 * 交易所布局 - 左侧导航 + 顶部工具栏
 * 适用于交易、行情、资产等页面
 */
export default function ExchangeLayout({ children }: ExchangeLayoutProps) {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const menuItems = [
    {
      key: "/exchange",
      icon: <LineChartOutlined />,
      label: t("nav.exchange"),
    },
    {
      key: "/markets",
      icon: <BarChartOutlined />,
      label: t("nav.markets"),
    },
    {
      key: "/swap",
      icon: <SwapOutlined />,
      label: t("nav.swap"),
    },
    {
      key: "/assets",
      icon: <WalletOutlined />,
      label: t("nav.assets"),
    },
    {
      key: "/portfolio",
      icon: <DashboardOutlined />,
      label: t("nav.portfolio"),
    },
    {
      key: "/signals",
      icon: <RiseOutlined />,
      label: t("nav.signals"),
    },
    {
      key: "/apps",
      icon: <AppstoreOutlined />,
      label: t("nav.apps"),
    },
  ];

  const handleMenuClick = ({ key }: { key: string }) => {
    navigate(key);
  };

  return (
    <Layout className="min-h-screen">
      {/* 顶部 Header */}
      <Layout.Header
        className="sticky top-0 z-50 flex h-16 items-center px-4 leading-none"
        style={{
          backgroundColor: "#141414",
          borderBottom: "1px solid #303030",
        }}
      >
        <Header />
      </Layout.Header>

      <Layout>
        {/* 左侧导航 */}
        <Sider
          collapsible
          collapsed={collapsed}
          onCollapse={setCollapsed}
          theme="dark"
          width={200}
          style={{
            borderRight: "1px solid #303030",
          }}
          trigger={null}
        >
          <div
            className="flex items-center justify-between p-4"
            style={{
              borderBottom: "1px solid #303030",
            }}
          >
            {!collapsed && <span className="text-lg font-bold">菜单</span>}
            <Button
              type="text"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed(!collapsed)}
              className="ml-auto"
            />
          </div>

          <Menu
            mode="inline"
            selectedKeys={[location.pathname]}
            items={menuItems}
            onClick={handleMenuClick}
            theme="dark"
            className="border-none"
          />
        </Sider>

        {/* 内容区域 */}
        <Layout style={{ backgroundColor: "#000000" }}>
          <Content className="p-4 pb-16 md:pb-4">
            <div className="mx-auto max-w-[1200px]">
              {children || <Outlet />}
            </div>
          </Content>
        </Layout>
      </Layout>

      {/* 移动端底部导航栏 */}
      <BottomNavBar />
    </Layout>
  );
}
