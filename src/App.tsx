import { Suspense } from "react";
import { useRoutes } from "react-router-dom";
import { Spin } from "antd";
import routes from "./routes";
import NetworkGuard from "./components/business/NetworkGuard";

// 加载组件
const PageLoading = () => (
  <div className="flex min-h-screen items-center justify-center">
    <Spin size="large" />
  </div>
);

export default function App() {
  const element = useRoutes(routes);
  return (
    <>
      <NetworkGuard />
      <Suspense fallback={<PageLoading />}>{element}</Suspense>
    </>
  );
}
