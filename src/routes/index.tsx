import { RouteObject, Navigate } from "react-router-dom";
import { lazy } from "react";
import { MainLayout } from "@/layouts";

// 懒加载页面组件
const Home = lazy(() => import("@/pages/Home"));
const Trader = lazy(() => import("@/pages/Trader"));
const Discover = lazy(() => import("@/pages/Discover"));
const Futures = lazy(() => import("@/pages/Futures"));
const TradingData = lazy(() => import("@/pages/TradingData"));
const Settings = lazy(() => import("@/pages/Settings"));
const MyAccount = lazy(() => import("@/pages/MyAccount"));
const MyStrategies = lazy(() => import("@/pages/MyStrategies"));
const MyFavorites = lazy(() => import("@/pages/MyFavorites"));
const InviteRewards = lazy(() => import("@/pages/InviteRewards"));

/**
 * 路由配置
 */
const routes: RouteObject[] = [
  {
    path: "/",
    element: <MainLayout />,
    children: [
      {
        index: true,
        element: <Home />,
      },
      {
        path: "trader/:address",
        element: <Trader />,
      },
      {
        path: "trader",
        element: <Navigate to="/" replace />,
      },
      {
        path: "discover",
        element: <Discover />,
      },
      {
        path: "futures/:symbol",
        element: <Futures />,
      },
      {
        path: "futures",
        element: <Navigate to="/futures/BTC" replace />,
      },
      {
        path: "trading-data/:symbol",
        element: <TradingData />,
      },
      {
        path: "trading-data",
        element: <Navigate to="/trading-data/BTC" replace />,
      },
      {
        path: "profile",
        element: <Navigate to="/settings" replace />,
      },
      {
        path: "settings",
        element: <Settings />,
      },
      {
        path: "my-account",
        element: <MyAccount />,
      },
      {
        path: "my-assets",
        element: <Navigate to="/my-account" replace />,
      },
      {
        path: "my-positions",
        element: <Navigate to="/my-account" replace />,
      },
      {
        path: "my-strategies",
        element: <MyStrategies />,
      },
      {
        path: "my-favorites",
        element: <MyFavorites />,
      },
      {
        path: "invite-rewards",
        element: <InviteRewards />,
      },
    ],
  },
  // 404 路由
  {
    path: "*",
    element: <Navigate to="/" replace />,
  },
];

export default routes;
