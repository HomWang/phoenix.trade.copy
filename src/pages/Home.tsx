import React, { useState } from "react";
import {
  ArrowRightOutlined,
  LineChartOutlined,
  SafetyOutlined,
  TeamOutlined,
  TrophyOutlined,
  RobotOutlined,
  ThunderboltOutlined,
  LockOutlined,
  PlusOutlined,
  MinusOutlined,
} from "@ant-design/icons";
import { Button, Card, Col, Row, Collapse, Spin, Input, Space } from "antd";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useKOLList, type KOLData } from "@/services/kol";
import { formatAmount, formatAddress } from "@/utils";

export default function Home() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [searchAddress, setSearchAddress] = useState("");

  // 获取顶级交易者数据
  const { data: kolListData, isLoading: loading } = useKOLList();

  const topTraders = React.useMemo(() => {
    const data = kolListData || [];
    if (Array.isArray(data) && data.length > 8) {
      return data.slice(0, 8) as unknown as KOLData[];
    }
    return data as unknown as KOLData[];
  }, [kolListData]);

  // 处理搜索
  const handleSearch = () => {
    if (searchAddress.trim()) {
      navigate(`/trader/${searchAddress.trim()}`);
    }
  };

  // 跑马灯内容
  const marqueeItems = [
    // Hyperliquid Logo
    {
      type: "logo",
      content: (
        <svg
          width="115"
          height="32"
          viewBox="0 0 115 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{ transform: "translateY(2px)" }}
        >
          <g clipPath="url(#clip0_623_29714)">
            <path
              d="M20.4523 14.5389C20.471 16.2176 20.1196 17.8218 19.4292 19.3544C18.4434 21.5368 16.0799 23.3213 13.9218 21.4218C12.1616 19.8736 11.8351 16.7306 9.19798 16.2705C5.7088 15.8477 5.62483 19.8923 3.34536 20.3492C0.804661 20.8653 -0.0380915 16.5938 -0.000774032 14.6539C0.0365434 12.714 0.552769 9.98759 2.76072 9.98759C5.30142 9.98759 5.47245 13.8332 8.69731 13.6249C11.8911 13.4073 11.947 9.40624 14.0337 7.69329C15.8343 6.2135 17.952 7.29847 19.0125 9.07982C19.9952 10.7275 20.4274 12.6612 20.4492 14.5389H20.4523Z"
              fill="white"
            />
            <path
              d="M30.0352 21.0644V8.08203H31.2666V13.6965H38.8607V8.08203H40.0736V21.0644H38.8607V14.7411H31.2666V21.0644H30.0352Z"
              fill="white"
            />
            <path
              d="M43.2892 25.0005L44.9685 20.8223L41.3301 12.0928H42.5989L44.9872 18.0057C45.124 18.3663 45.3168 18.8451 45.5656 19.442C45.6029 19.3549 45.6402 19.2586 45.6776 19.1529C45.7149 19.0472 45.7522 18.9508 45.7895 18.8638C45.8642 18.7021 45.9295 18.5498 45.9854 18.4068C46.0414 18.2638 46.0943 18.1239 46.144 17.9871L48.3831 12.0928H49.5959L44.5021 25.0005H43.2892Z"
              fill="white"
            />
            <path
              d="M50.8262 25V12.0922H51.983V13.7336C52.2816 13.1741 52.7138 12.7171 53.2798 12.3627C53.8458 12.0083 54.4771 11.8311 55.1737 11.8311C56.0071 11.8311 56.7317 12.0331 57.3474 12.4373C57.9631 12.8414 58.4358 13.401 58.7655 14.116C59.0951 14.8311 59.2599 15.6425 59.2599 16.5502C59.2599 17.458 59.0889 18.2912 58.7468 19.0124C58.4047 19.7336 57.9227 20.2994 57.3007 20.7098C56.6788 21.1202 55.9698 21.3254 55.1737 21.3254C54.5019 21.3254 53.8831 21.1637 53.3171 20.8404C52.7511 20.5171 52.3064 20.0445 51.983 19.4228V25H50.8262ZM55.0057 20.3927C55.6152 20.3927 56.1532 20.2311 56.6197 19.9077C57.0862 19.5844 57.4438 19.1336 57.6926 18.5554C57.9414 17.9772 58.0658 17.3088 58.0658 16.5502C58.0658 15.7917 57.9383 15.1637 57.6833 14.5917C57.4283 14.0197 57.0706 13.5751 56.6104 13.258C56.1501 12.9409 55.6152 12.7824 55.0057 12.7824C54.3962 12.7824 53.8769 12.9378 53.4104 13.2487C52.9439 13.5596 52.5801 14.001 52.3189 14.573C52.0576 15.145 51.927 15.8041 51.927 16.5502C51.927 17.2963 52.0576 17.9772 52.3189 18.5554C52.5801 19.1336 52.9408 19.5844 53.4011 19.9077C53.8613 20.2311 54.3962 20.3927 55.0057 20.3927Z"
              fill="white"
            />
            <path
              d="M64.7835 21.3254C63.9376 21.3254 63.1944 21.1388 62.5538 20.7658C61.9132 20.3927 61.4156 19.8456 61.0611 19.1243C60.7066 18.4031 60.5293 17.5388 60.5293 16.5316C60.5293 15.6362 60.7128 14.8311 61.0797 14.116C61.4467 13.401 61.9474 12.8414 62.5818 12.4373C63.2162 12.0331 63.9252 11.8311 64.7089 11.8311C65.5547 11.8311 66.2762 12.0238 66.8733 12.4093C67.4703 12.7948 67.9244 13.3388 68.2354 14.0414C68.5463 14.744 68.7018 15.5616 68.7018 16.4943V16.7368H61.6861C61.6861 17.5077 61.8167 18.1668 62.078 18.714C62.3392 19.2611 62.7062 19.6777 63.1788 19.9637C63.6515 20.2497 64.1926 20.3927 64.8021 20.3927C65.5236 20.3927 66.1238 20.2217 66.6027 19.8798C67.0816 19.5378 67.3771 19.0248 67.489 18.3409H68.6458C68.5588 18.9129 68.3566 19.4228 68.0394 19.8704C67.7222 20.3181 67.2869 20.6725 66.7333 20.9336C66.1798 21.1948 65.5298 21.3254 64.7835 21.3254ZM67.4703 15.8601C67.4579 14.9274 67.2091 14.1813 66.724 13.6217C66.2389 13.0621 65.5672 12.7824 64.7089 12.7824C63.8506 12.7824 63.1882 13.0715 62.6471 13.6497C62.106 14.2279 61.7981 14.9647 61.7235 15.8601H67.4703Z"
              fill="white"
            />
            <path
              d="M70.4904 21.0645V12.0924H71.6472V13.8831C71.896 13.2862 72.2848 12.795 72.8134 12.4095C73.3421 12.024 73.9609 11.8313 74.67 11.8313C74.8441 11.8313 75.012 11.8437 75.1737 11.8686V12.9878C74.9623 12.9629 74.7757 12.9505 74.614 12.9505C74.0169 12.9505 73.4945 13.0841 73.0466 13.3515C72.5988 13.6189 72.2537 14.0012 72.0111 14.4987C71.7685 14.9961 71.6472 15.5743 71.6472 16.2334V21.0645H70.4904Z"
              fill="white"
            />
            <path
              d="M78.0471 20.8158L77.9942 21.0676H74.334L74.3869 20.8158C75.3975 20.707 75.8111 20.4179 75.9728 19.6625L78.0284 9.97852C78.2461 8.98681 77.9382 8.82515 76.8933 9.03966L76.9462 8.78785L79.1821 8.0293H79.434L76.9618 19.6593C76.8 20.4179 77.0706 20.7039 78.044 20.8127L78.0471 20.8158Z"
              fill="white"
            />
            <path
              d="M82.1701 20.8158L82.1173 21.0676H78.457L78.5099 20.8158C79.5206 20.707 79.9342 20.4179 80.0959 19.6625L81.3398 13.765C81.5575 12.7547 81.2683 12.6117 80.2047 12.8262L80.2576 12.5744L82.4935 11.8158H82.7454L81.0848 19.6594C80.9231 20.4179 81.1936 20.7039 82.167 20.8127L82.1701 20.8158ZM82.7828 8.55469C83.271 8.55469 83.5944 8.93396 83.5415 9.41894C83.47 9.90702 83.0378 10.2676 82.5682 10.2676C82.0644 10.2676 81.7192 9.90702 81.7938 9.41894C81.8467 8.93085 82.2821 8.55469 82.7859 8.55469H82.7828Z"
              fill="white"
            />
            <path
              d="M88.4734 23.6663L89.4779 19.028C88.8466 20.3989 87.5312 21.3347 86.1411 21.3347C83.9052 21.3347 82.8572 19.2238 83.5258 16.0684C83.9953 13.7772 86.0509 11.8124 88.4859 11.8124C89.6054 11.8124 90.5228 12.316 90.9022 13.0559L91.7512 11.8124H92.003L89.4655 23.6601C89.2851 24.4715 89.935 24.6331 90.585 24.7419L90.5321 24.9938H86.3308L86.3837 24.7419C87.5934 24.6331 88.2962 24.4715 88.4765 23.6601L88.4734 23.6663ZM86.7382 20.6694C87.8919 20.6694 89.0456 19.6777 89.5867 18.487L90.3455 14.9337C90.5446 13.6528 89.9319 12.3191 88.1811 12.3191C86.4303 12.3191 85.062 13.8331 84.6111 16.0497C84.0327 18.773 84.8443 20.6663 86.7382 20.6663V20.6694Z"
              fill="white"
            />
            <path
              d="M104.518 20.8158L104.465 21.0676H100.805L100.858 20.8158C101.868 20.707 102.282 20.4179 102.444 19.6625L103.687 13.765C103.905 12.7547 103.616 12.6117 102.552 12.8262L102.605 12.5744L104.841 11.8158H105.093L103.432 19.6594C103.271 20.4179 103.541 20.7039 104.515 20.8127L104.518 20.8158ZM105.13 8.55469C105.619 8.55469 105.942 8.93396 105.889 9.41894C105.818 9.90702 105.385 10.2676 104.916 10.2676C104.412 10.2676 104.067 9.90702 104.141 9.41894C104.194 8.93085 104.63 8.55469 105.134 8.55469H105.13Z"
              fill="white"
            />
            <path
              d="M99.3212 19.6401L100.152 15.6795L100.969 11.8184H100.717L98.4815 12.5769L98.4287 12.8287C99.4736 12.6111 99.7814 12.7572 99.5638 13.7676L98.5002 18.7976C97.3278 19.8982 96.4975 20.5479 95.4868 20.5479C94.2429 20.5479 93.593 19.6992 93.9008 18.2412L95.2722 11.8215H95.0203L92.7658 12.58L92.7129 12.8318C93.7764 12.6142 94.0656 12.7603 93.8666 13.7707L92.8933 18.3873C92.5139 20.1002 93.3815 21.3437 94.9861 21.3437C96.0497 21.3437 96.9857 20.75 98.4256 19.2049L98.3572 19.5313V19.5469H98.354L98.0306 21.0764H100.354L100.407 20.8028C99.4331 20.694 99.1626 20.4049 99.3243 19.6494L99.3212 19.6401Z"
              fill="white"
            />
            <path
              d="M114.269 11.4801L114.996 8.0293H114.745L112.509 8.78785L112.456 9.03966C113.501 8.82204 113.809 8.98681 113.591 9.97852L112.96 12.9163C112.562 12.248 111.697 11.8158 110.686 11.8158C108.233 11.8158 106.196 13.7619 105.673 16.2334C105.042 19.2272 106.071 21.335 108.326 21.335C109.732 21.335 111.069 20.3806 111.681 19.0096L111.52 19.7961L111.249 21.0645L113.572 21.0459L113.625 20.7941C112.652 20.6853 112.381 20.3961 112.543 19.6407L114.266 11.4801H114.269ZM111.787 18.4687C111.246 19.678 110.092 20.6697 108.92 20.6697C107.026 20.6697 106.214 18.7764 106.756 16.2148C107.259 13.8334 108.702 12.3195 110.382 12.3195C112.173 12.3195 112.77 13.7402 112.534 15.0334L112.45 15.4252L111.79 18.4687H111.787Z"
              fill="white"
            />
          </g>
          <defs>
            <clipPath id="clip0_623_29714">
              <rect width="115" height="32" fill="white" />
            </clipPath>
          </defs>
        </svg>
      ),
    },
    // Aster Logo
    {
      type: "logo",
      content: (
        <div className="flex items-center gap-2">
          <svg
            width="121"
            height="24"
            viewBox="0 0 121 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M9.13309 30.4398L9.88315 26.9871C10.7197 23.1362 7.77521 19.4988 3.82118 19.4988H0.385363C1.4689 24.3374 4.75127 28.3496 9.13309 30.4398Z"
              fill="url(#paint0_linear_428_3535)"
            />
            <path
              d="M10.64 31.0663C12.3326 31.6707 14.1567 32 16.0579 32C23.7199 32 30.1285 26.6527 31.7305 19.4988H21.249C16.5244 19.4988 12.4396 22.7824 11.44 27.3838L10.64 31.0663Z"
              fill="url(#paint1_linear_428_3535)"
            />
            <path
              d="M32.0038 17.8987C32.0778 17.2756 32.1159 16.6415 32.1159 15.9985C32.1159 7.60402 25.629 0.719287 17.3779 0.0503251L15.1273 10.4105C14.2907 14.2614 17.2352 17.8987 21.1892 17.8987H32.0038Z"
              fill="url(#paint2_linear_428_3535)"
            />
            <path
              d="M15.7459 0C7.02134 0.165717 0 7.26504 0 15.9985C0 16.6415 0.0380539 17.2756 0.112041 17.8987H3.76146C8.48603 17.8987 12.5709 14.6151 13.5705 10.0137L15.7459 0Z"
              fill="url(#paint3_linear_428_3535)"
            />
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M70.3554 10.8312C70.1543 10.5981 69.8861 10.3734 69.5508 10.157C69.2156 9.9406 68.8384 9.74916 68.4193 9.5827C68.0002 9.39958 67.5392 9.25809 67.0363 9.15821C66.5502 9.04168 66.0389 8.98342 65.5025 8.98342C64.1279 8.98342 63.1137 9.24144 62.46 9.75748C61.8062 10.2735 61.4793 10.981 61.4793 11.8799C61.4793 12.5125 61.647 13.0119 61.9822 13.3781C62.3175 13.7443 62.8288 14.044 63.5161 14.277C64.2201 14.5101 65.1086 14.7514 66.1814 15.0011C67.4219 15.2675 68.4947 15.5921 69.3999 15.975C70.3052 16.3578 71.0008 16.8739 71.487 17.5231C71.9731 18.1556 72.2162 19.0046 72.2162 20.07C72.2162 20.919 72.0485 21.6597 71.7133 22.2923C71.3948 22.9082 70.9422 23.4243 70.3554 23.8404C69.7687 24.2399 69.0814 24.5396 68.2936 24.7393C67.5057 24.9225 66.6508 25.014 65.7288 25.014C64.8236 25.014 63.9351 24.9225 63.0635 24.7393C62.2085 24.5396 61.3955 24.2566 60.6244 23.8904C59.8533 23.5241 59.1325 23.0664 58.462 22.517L59.5432 20.6193C59.8114 20.9023 60.155 21.1853 60.5741 21.4683C61.01 21.7346 61.4961 21.9843 62.0325 22.2174C62.5857 22.4504 63.1808 22.6419 63.8178 22.7917C64.4548 22.9249 65.1086 22.9915 65.7791 22.9915C67.0531 22.9915 68.0421 22.7667 68.7462 22.3173C69.4502 21.8512 69.8023 21.177 69.8023 20.2947C69.8023 19.6289 69.6011 19.0962 69.1988 18.6967C68.8132 18.2971 68.2349 17.9642 67.4638 17.6979C66.6927 17.4315 65.754 17.1652 64.6476 16.8988C63.4406 16.5992 62.4265 16.2746 61.6051 15.925C60.7837 15.5588 60.1634 15.0844 59.7443 14.5017C59.342 13.9191 59.1409 13.1617 59.1409 12.2295C59.1409 11.0975 59.4175 10.1404 59.9706 9.35797C60.5238 8.57558 61.2866 7.98463 62.2588 7.58511C63.2311 7.1856 64.3291 6.98584 65.5528 6.98584C66.3574 6.98584 67.1034 7.06907 67.7907 7.23554C68.4947 7.402 69.1485 7.63505 69.752 7.93469C70.3555 8.23433 70.9086 8.59223 71.4115 9.00839L70.3554 10.8312ZM82.4093 9.10828H88.5697V7.1107H73.9858V9.10828H80.1462V24.8392H82.4093V9.10828ZM103.764 22.8417V24.8392H91.6439V7.1107H103.537V9.10828H93.9069V14.8513H102.28V16.7241H93.9069V22.8417H103.764ZM107.371 24.8392V7.1107H115.015C115.803 7.1107 116.524 7.27717 117.178 7.6101C117.831 7.92638 118.401 8.35919 118.888 8.90853C119.374 9.44121 119.751 10.0488 120.019 10.7313C120.287 11.3972 120.421 12.0797 120.421 12.7788C120.421 13.5945 120.262 14.3686 119.944 15.101C119.642 15.8335 119.206 16.4577 118.636 16.9738C118.083 17.4898 117.429 17.8477 116.675 18.0475L121 24.8392H118.435L114.361 18.4719H109.634V24.8392H107.371ZM109.634 16.4744H115.04C115.661 16.4744 116.197 16.3079 116.65 15.975C117.119 15.6254 117.479 15.1676 117.731 14.6016C117.999 14.0356 118.133 13.4281 118.133 12.7788C118.133 12.113 117.982 11.5054 117.681 10.956C117.379 10.3901 116.985 9.94061 116.499 9.60768C116.013 9.27475 115.476 9.10828 114.89 9.10828H109.634V16.4744ZM49.9381 7.1107H48.0271L40.71 24.8392H43.1239L45.2109 19.6455H52.704L54.8162 24.8392H57.2301L49.9381 7.1107ZM48.9826 9.70756L52.2011 17.8976H45.6635L48.9826 9.70756Z"
              fill="white"
            />
            <defs>
              <linearGradient
                id="paint0_linear_428_3535"
                x1="18.9416"
                y1="4.14314e-07"
                x2="12.6408"
                y2="32.0507"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#F4D5B1" />
                <stop offset="1" stopColor="#FFD29F" />
              </linearGradient>
              <linearGradient
                id="paint1_linear_428_3535"
                x1="18.9416"
                y1="4.14314e-07"
                x2="12.6408"
                y2="32.0507"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#F4D5B1" />
                <stop offset="1" stopColor="#FFD29F" />
              </linearGradient>
              <linearGradient
                id="paint2_linear_428_3535"
                x1="18.9416"
                y1="4.14314e-07"
                x2="12.6408"
                y2="32.0507"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#F4D5B1" />
                <stop offset="1" stopColor="#FFD29F" />
              </linearGradient>
              <linearGradient
                id="paint3_linear_428_3535"
                x1="18.9416"
                y1="4.14314e-07"
                x2="12.6408"
                y2="32.0507"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#F4D5B1" />
                <stop offset="1" stopColor="#FFD29F" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      ),
    },
    { icon: "🔥", text: "交易员 0x1a2b...3c4d 今日收益 +$12,500" },
    { icon: "🎯", text: "平台总交易员突破 1,286 位" },
    { icon: "💰", text: "交易员 0x5e6f...7g8h 胜率达 92.5%" },
    { icon: "⚡", text: "ETH/USDT 实时价格 $2,345.67" },
    { icon: "🏆", text: "本周最佳交易员收益 +$85,000" },
    { icon: "🌟", text: "新增 128 位交易员加入平台" },
    { icon: "📊", text: "平台累计交易量超 $500M" },
  ];

  const features = [
    {
      icon: <TrophyOutlined className="text-primary text-3xl" />,
      title: t("home.feature1Title"),
      desc: t("home.feature1Desc"),
    },
    {
      icon: <LineChartOutlined className="text-primary text-3xl" />,
      title: t("home.feature2Title"),
      desc: t("home.feature2Desc"),
    },
    {
      icon: <SafetyOutlined className="text-primary text-3xl" />,
      title: t("home.feature3Title"),
      desc: t("home.feature3Desc"),
    },
    {
      icon: <TeamOutlined className="text-primary text-3xl" />,
      title: t("home.feature4Title"),
      desc: t("home.feature4Desc"),
    },
    {
      icon: <RobotOutlined className="text-primary text-3xl" />,
      title: t("home.feature5Title"),
      desc: t("home.feature5Desc"),
    },
    {
      icon: <ThunderboltOutlined className="text-primary text-3xl" />,
      title: t("home.feature6Title"),
      desc: t("home.feature6Desc"),
    },
    {
      icon: <LockOutlined className="text-primary text-3xl" />,
      title: t("home.feature7Title"),
      desc: t("home.feature7Desc"),
    },
  ];

  return (
    <div className="bg-bg-primary min-h-screen">
      <div className="mx-auto max-w-[1200px]">
        {/* 发现顶级交易者 - 左右布局 */}
        <section className="px-4 py-16 md:py-24">
          <div className="mx-auto max-w-7xl">
            <div className="justify-between xl:flex">
              {/* 左侧：文案描述 */}
              <div className="w-full xl:w-1/2">
                <h2 className="text-text-primary mb-4 text-4xl font-bold md:text-5xl">
                  {t("home.discoverTopTraders")}
                </h2>
                <p className="text-text-secondary mb-6 text-lg leading-relaxed">
                  {t("home.discoverDescription")}
                </p>

                {/* 关键数据统计 */}
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { value: "1,286", label: t("home.totalTraders") },
                    { value: "$2.8B+", label: t("home.totalVolume") },
                    { value: "68.8%", label: t("home.avgWinRate") },
                    { value: "500K+", label: t("home.activeTrades") },
                  ].map((item, i) => (
                    <div
                      key={i}
                      className="bg-bg-tertiary border-btn-default rounded-lg border p-4 transition-all hover:shadow-lg"
                    >
                      <div className="text-text-primary text-2xl font-bold md:text-3xl">
                        {item.value}
                      </div>
                      <div className="text-text-secondary mt-1 text-xs md:text-sm">
                        {item.label}
                      </div>
                    </div>
                  ))}
                </div>
                {/* 搜索框 */}
                <div className="mt-8">
                  <Space.Compact size="large" style={{ width: "100%" }}>
                    <Input
                      size="large"
                      placeholder={
                        t("home.searchTraderPlaceholder") || "输入交易者地址..."
                      }
                      value={searchAddress}
                      onChange={e => setSearchAddress(e.target.value)}
                      onPressEnter={handleSearch}
                      style={{
                        backgroundColor: "#1e2329",
                        borderColor: "#2b3139",
                      }}
                      className="text-text-primary bg-bg-tertiary placeholder-text-secondary"
                    />
                    <Button
                      type="primary"
                      size="large"
                      onClick={handleSearch}
                      style={{
                        background: "#e8b36f",
                        borderColor: "#e8b36f",
                        color: "#181a20",
                      }}
                    >
                      {t("common.search") || "搜索"}
                    </Button>
                  </Space.Compact>
                </div>
              </div>

              {/* 右侧：交易者卡片网格 */}
              <div className="bg-bg-tertiary mt-8 rounded-xl p-4 sm:mt-0 xl:ms-4 xl:w-2/5">
                {/* 右上角跳转链接 */}
                <div className="mb-4 flex items-center justify-between">
                  <div>热门交易者</div>
                  <Button
                    type="link"
                    onClick={() => navigate("/discover")}
                    className="text-fs12 text-text-secondary! hover:text-primary! flex items-center gap-1 p-0! transition-colors"
                  >
                    {t("home.viewAllTraders")}
                    <ArrowRightOutlined />
                  </Button>
                </div>

                {loading ? (
                  <div className="flex h-96 items-center justify-center">
                    <Spin size="large" />
                  </div>
                ) : topTraders.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="">
                          <th className="text-text-secondary pb-3 text-left text-xs font-medium">
                            {t("home.traderAddress")}
                          </th>
                          <th className="text-text-secondary pb-3 text-right text-xs font-medium">
                            {t("home.totalProfit")}
                          </th>
                          <th className="text-text-secondary pb-3 text-right text-xs font-medium">
                            {t("home.winRate")}
                          </th>
                          {/* <th className="text-text-secondary pb-3 text-right text-xs font-medium">
                            {t("accountValue.maxDrawdownRatio")}
                          </th> */}
                        </tr>
                      </thead>
                      <tbody>
                        {topTraders.map(trader => (
                          <tr
                            key={trader.address}
                            className="hover:bg-btn-default/30 cursor-pointer transition-colors"
                            onClick={() =>
                              navigate(`/trader/${trader.address}`)
                            }
                          >
                            <td className="text-text-primary py-3 font-mono text-xs font-medium">
                              {trader.remark || formatAddress(trader.address)}
                            </td>
                            <td
                              className={`py-3 text-right text-xs font-bold ${
                                trader.profit >= 0 ? "text-buy" : "text-sell"
                              }`}
                            >
                              {trader.profit >= 0 ? "+" : ""}$
                              {formatAmount(trader.profit, i18n.language, 2)}
                            </td>
                            <td className="text-text-primary py-3 text-right text-xs font-bold">
                              {trader.win_ratio ? trader.win_ratio : "0"}%
                            </td>
                            {/* <td className="text-text-primary py-3 text-right text-xs font-bold">
                              {trader.max_drawdown_ratio
                                ? trader.max_drawdown_ratio
                                : "0"}
                              %
                            </td> */}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-text-secondary flex h-96 items-center justify-center">
                    {t("common.noData")}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* 跑马灯 - 实时动态滚动 */}
      <section className="group bg-bg-tertiary overflow-hidden py-4">
        <div className="relative">
          <div className="flex whitespace-nowrap">
            <div className="animate-marquee flex items-center gap-8 group-hover:[animation-play-state:paused]">
              {/* 渲染两次相同内容实现无缝滚动 */}
              {[...Array(2)].map((_, groupIndex) =>
                marqueeItems.map((item, index) => (
                  <div
                    key={`${groupIndex}-${index}`}
                    className="flex items-center gap-2"
                  >
                    {item.type === "logo" ? (
                      item.content
                    ) : (
                      <>
                        <span className="text-primary">{item.icon}</span>
                        <span className="text-text-secondary text-sm">
                          {item.text}
                        </span>
                      </>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1200px]">
        {/* 核心优势 - 清爽卡片网格 */}
        <section className="px-4 py-16">
          <div className="mx-auto max-w-7xl">
            <h2 className="text-text-primary mb-12 text-center text-4xl font-bold md:mb-16 md:text-5xl">
              {t("home.whyChooseUs")}
            </h2>

            <Row gutter={[20, 20]}>
              {features.map((feature, i) => (
                <Col xs={24} sm={12} lg={8} key={i}>
                  <div className="border-border-primary bg-bg-tertiary h-full rounded-lg border p-6 transition-all hover:shadow-lg">
                    <div className="mb-5">{feature.icon}</div>
                    <h3 className="text-text-primary mb-3 text-xl font-bold">
                      {feature.title}
                    </h3>
                    <p className="text-text-secondary text-base leading-relaxed">
                      {feature.desc}
                    </p>
                  </div>
                </Col>
              ))}
            </Row>
          </div>
        </section>

        {/* FAQ 常见问题 */}
        <section className="py-16 md:py-24">
          <h2 className="text-text-primary mb-12 text-center text-4xl font-bold md:mb-16 md:text-5xl">
            {t("home.faqTitle")}
          </h2>
          <div className="mx-auto max-w-4xl">
            <Collapse
              accordion
              ghost
              expandIcon={({ isActive }) =>
                isActive ? (
                  <MinusOutlined
                    style={{ color: "#e8b36f", fontSize: "14px" }}
                  />
                ) : (
                  <PlusOutlined
                    style={{ color: "#848e9c", fontSize: "14px" }}
                  />
                )
              }
              expandIconPosition="end"
              style={{ backgroundColor: "transparent" }}
              items={[
                {
                  key: "1",
                  label: (
                    <div className="flex items-center gap-3">
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
                        style={{
                          backgroundColor: "#e8b36f",
                          color: "#181a20",
                        }}
                      >
                        1
                      </span>
                      <span className="text-text-primary text-lg font-semibold">
                        {t("home.faq1Question")}
                      </span>
                    </div>
                  ),
                  children: (
                    <p
                      className="text-text-secondary pl-10 text-base leading-relaxed"
                      dangerouslySetInnerHTML={{
                        __html: t("home.faq1Answer"),
                      }}
                    />
                  ),
                  style: {
                    marginBottom: "12px",
                    backgroundColor: "transparent",
                    borderBottom: "1px solid #2b3139",
                    padding: "12px 0",
                  },
                },
                {
                  key: "2",
                  label: (
                    <div className="flex items-center gap-3">
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
                        style={{
                          backgroundColor: "#e8b36f",
                          color: "#181a20",
                        }}
                      >
                        2
                      </span>
                      <span className="text-text-primary text-lg font-semibold">
                        {t("home.faq2Question")}
                      </span>
                    </div>
                  ),
                  children: (
                    <p
                      className="text-text-secondary pl-10 text-base leading-relaxed"
                      dangerouslySetInnerHTML={{
                        __html: t("home.faq2Answer"),
                      }}
                    />
                  ),
                  style: {
                    marginBottom: "12px",
                    backgroundColor: "transparent",
                    borderBottom: "1px solid #2b3139",
                    padding: "12px 0",
                  },
                },
                {
                  key: "3",
                  label: (
                    <div className="flex items-center gap-3">
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
                        style={{
                          backgroundColor: "#e8b36f",
                          color: "#181a20",
                        }}
                      >
                        3
                      </span>
                      <span className="text-text-primary text-lg font-semibold">
                        {t("home.faq3Question")}
                      </span>
                    </div>
                  ),
                  children: (
                    <p
                      className="text-text-secondary pl-10 text-base leading-relaxed"
                      dangerouslySetInnerHTML={{
                        __html: t("home.faq3Answer"),
                      }}
                    />
                  ),
                  style: {
                    marginBottom: "12px",
                    backgroundColor: "transparent",
                    borderBottom: "1px solid #2b3139",
                    padding: "12px 0",
                  },
                },
                {
                  key: "4",
                  label: (
                    <div className="flex items-center gap-3">
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
                        style={{
                          backgroundColor: "#e8b36f",
                          color: "#181a20",
                        }}
                      >
                        4
                      </span>
                      <span className="text-text-primary text-lg font-semibold">
                        {t("home.faq4Question")}
                      </span>
                    </div>
                  ),
                  children: (
                    <p
                      className="text-text-secondary pl-10 text-base leading-relaxed"
                      dangerouslySetInnerHTML={{
                        __html: t("home.faq4Answer"),
                      }}
                    />
                  ),
                  style: {
                    marginBottom: "12px",
                    backgroundColor: "transparent",
                    borderBottom: "1px solid #2b3139",
                    padding: "12px 0",
                  },
                },
                {
                  key: "5",
                  label: (
                    <div className="flex items-center gap-3">
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
                        style={{
                          backgroundColor: "#e8b36f",
                          color: "#181a20",
                        }}
                      >
                        5
                      </span>
                      <span className="text-text-primary text-lg font-semibold">
                        {t("home.faq5Question")}
                      </span>
                    </div>
                  ),
                  children: (
                    <p
                      className="text-text-secondary pl-10 text-base leading-relaxed"
                      dangerouslySetInnerHTML={{
                        __html: t("home.faq5Answer"),
                      }}
                    />
                  ),
                  style: {
                    marginBottom: "12px",
                    backgroundColor: "transparent",
                    borderBottom: "1px solid #2b3139",
                    padding: "12px 0",
                  },
                },
              ]}
            />
          </div>
        </section>
      </div>

      {/* CTA 区域 - 极简专业 */}
      <section>
        <div
          className="py-16 text-center"
          style={{
            borderColor: "#2b3139",
            backgroundColor: "#1e2329",
          }}
        >
          <h2 className="text-text-primary mb-4 text-3xl font-bold md:text-4xl">
            {t("home.readyToStart")}
          </h2>
          <p className="text-text-secondary mb-8 text-lg md:text-xl">
            {t("home.joinThousands")}
          </p>

          <Button
            type="primary"
            size="large"
            icon={<ArrowRightOutlined />}
            onClick={() => navigate("/discover")}
            className="h-12 rounded px-10 text-base font-medium shadow-lg"
            style={{
              background: "#e8b36f",
              borderColor: "#e8b36f",
              color: "#181a20",
            }}
          >
            {t("home.ctaButton")}
          </Button>
        </div>
      </section>
    </div>
  );
}
