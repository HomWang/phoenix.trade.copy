import {
  HomeOutlined,
  CompassOutlined,
  LineChartOutlined,
  BarChartOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";

interface NavItem {
  key: string;
  path: string;
  icon: React.ReactNode;
  label: string;
  match?: (pathname: string) => boolean;
}

/**
 * 底部导航栏组件 - 仅在移动端显示
 */
export default function BottomNavBar() {
  const { t } = useTranslation();
  const location = useLocation();

  const navItems: NavItem[] = [
    {
      key: "home",
      path: "/",
      icon: <HomeOutlined className="text-lg" />,
      label: t("nav.home"),
      match: pathname => pathname === "/",
    },
    {
      key: "discover",
      path: "/discover",
      icon: <CompassOutlined className="text-lg" />,
      label: t("discover.title"),
      match: pathname => pathname === "/discover",
    },
    {
      key: "futures",
      path: "/futures/BTC",
      icon: <LineChartOutlined className="text-lg" />,
      label: t("nav.futures"),
      match: pathname => pathname.startsWith("/futures"),
    },
    {
      key: "data",
      path: "/trading-data/BTC",
      icon: <BarChartOutlined className="text-lg" />,
      label: t("nav.tradingData"),
      match: pathname => pathname.startsWith("/trading-data"),
    },
    {
      key: "profile",
      path: "/my-account",
      icon: <UserOutlined className="text-lg" />,
      label: t("nav.myAccount"),
      match: pathname =>
        pathname.startsWith("/my-account") ||
        pathname.startsWith("/my-strategies") ||
        pathname.startsWith("/my-favorites") ||
        pathname.startsWith("/settings") ||
        pathname.startsWith("/invite-rewards"),
    },
  ];

  const isActive = (item: NavItem) => {
    if (item.match) {
      return item.match(location.pathname);
    }
    return location.pathname === item.path;
  };

  return (
    <div className="bg-bg-primary fixed right-0 bottom-0 left-0 z-50 md:hidden">
      <div className="flex items-center justify-around">
        {navItems.map(item => {
          const active = isActive(item);
          return (
            <Link
              key={item.key}
              to={item.path}
              className="flex flex-1 flex-col items-center justify-center py-2 transition-colors"
            >
              <div
                className={
                  active
                    ? "text-primary"
                    : "text-text-tertiary hover:text-text-secondary"
                }
              >
                {item.icon}
              </div>
              <span
                className={`text-xs ${
                  active
                    ? "text-primary font-medium"
                    : "text-text-tertiary hover:text-text-secondary"
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
