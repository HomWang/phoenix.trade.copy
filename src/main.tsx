import { RainbowKitProvider } from "@rainbow-me/rainbowkit";
import "@rainbow-me/rainbowkit/styles.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { App as AntdApp, ConfigProvider, theme } from "antd";
import enUS from "antd/locale/en_US";
import zhCN from "antd/locale/zh_CN";
import { useAtom } from "jotai";
import React, { useEffect } from "react";
import ReactDOM from "react-dom/client";
import { useTranslation } from "react-i18next";
import { BrowserRouter } from "react-router-dom";
import { WagmiProvider } from "wagmi";
import App from "./App";
import { wagmiConfig } from "./config/wagmi";
import "./index.css";
import "./locales"; // 初始化 i18n
import { languageAtom } from "./stores";
import { setQueryClient } from "./services/futures";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30000, // 30秒默认缓存
      gcTime: 5 * 60 * 1000, // 5分钟垃圾回收
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

// 设置 QueryClient 到 futures 服务中供手动缓存使用
setQueryClient(queryClient);

function AppWrapper() {
  const { i18n } = useTranslation();
  const [language, setLanguage] = useAtom(languageAtom);

  // 同步 i18n 语言到状态
  useEffect(() => {
    setLanguage(i18n.language);

    const handleLanguageChange = (lng: string) => {
      setLanguage(lng);
    };

    i18n.on("languageChanged", handleLanguageChange);

    return () => {
      i18n.off("languageChanged", handleLanguageChange);
    };
  }, [i18n, setLanguage]);

  // 动态更新 HTML lang 属性
  useEffect(() => {
    // 将 i18n 语言代码映射到标准的 HTML lang 代码
    const langMap: Record<string, string> = {
      "zh-Hans": "zh-Hans",
      "zh-Hant": "zh-Hant",
      "en-US": "en",
    };
    const htmlLang = langMap[language] || language;
    document.documentElement.lang = htmlLang;
  }, [language]);

  // 获取 Antd 语言包
  const antdLocale = language === "en-US" ? enUS : zhCN;

  return (
    <ConfigProvider
      locale={antdLocale}
      theme={{
        algorithm: theme.darkAlgorithm,
        token: {
          colorPrimary: "#e8b36f",
          colorBgElevated: "#1e2329",
          colorText: "#eaecef",
          colorTextSecondary: "#848e9c",
          colorBorder: "#2b3139",
          colorBgContainer: "#181a20",
          colorSuccess: "#0ecb81",
          colorError: "#f6465d",
        },
      }}
    >
      <AntdApp>
        <App />
      </AntdApp>
    </ConfigProvider>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  // <React.StrictMode>
  <BrowserRouter>
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider
          modalSize="compact"
          appInfo={{
            appName: "BesTrader",
            learnMoreUrl: "https://www.bestrader.ai",
          }}
          showRecentTransactions={true}
        >
          <AppWrapper />
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  </BrowserRouter>
  // </React.StrictMode>
);
