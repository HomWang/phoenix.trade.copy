import { CopyOutlined } from "@ant-design/icons";
import { App } from "antd";
import { useTranslation } from "react-i18next";

interface CopyButtonProps {
  text: string; // 要复制的文本
  className?: string; // 自定义样式类名
  iconClassName?: string; // 图标样式类名
  size?: "small" | "medium" | "large"; // 按钮尺寸
  showBackground?: boolean; // 是否显示背景色
}

export default function CopyButton({
  text,
  className = "",
  iconClassName = "",
  size = "medium",
  showBackground = true,
}: CopyButtonProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();

  // 尺寸映射
  const sizeMap = {
    small: "h-5 w-5",
    medium: "h-6 w-6",
    large: "h-8 w-8",
  };

  const iconSizeMap = {
    small: "text-xs",
    medium: "text-xs",
    large: "text-sm",
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      message.success(t("common.copySuccess") || "复制成功");
    } catch (err) {
      message.error(t("common.copyFailed") || "复制失败");
    }
  };

  return (
    <button
      onClick={handleCopy}
      className={`flex cursor-pointer items-center justify-center rounded transition-colors ${sizeMap[size]} ${className}`}
      style={{
        color: "#848e9c",
        backgroundColor: showBackground ? "transparent" : "transparent",
      }}
      onMouseEnter={e => {
        if (showBackground) {
          e.currentTarget.style.backgroundColor = "rgba(43, 49, 57, 0.5)";
        }
        e.currentTarget.style.color = "#eaecef";
      }}
      onMouseLeave={e => {
        e.currentTarget.style.backgroundColor = "transparent";
        e.currentTarget.style.color = "#848e9c";
      }}
    >
      <CopyOutlined className={`${iconSizeMap[size]} ${iconClassName}`} />
    </button>
  );
}
