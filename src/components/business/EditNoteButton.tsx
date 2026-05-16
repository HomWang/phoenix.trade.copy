import { EditOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

interface EditNoteButtonProps {
  onClick: () => void; // 点击事件回调
  className?: string; // 自定义样式类名
  iconClassName?: string; // 图标样式类名
  size?: "small" | "medium" | "large"; // 按钮尺寸
  showBackground?: boolean; // 是否显示背景色
}

export default function EditNoteButton({
  onClick,
  className = "",
  iconClassName = "",
  size = "medium",
  showBackground = true,
}: EditNoteButtonProps) {
  const { t } = useTranslation();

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

  return (
    <button
      onClick={onClick}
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
      title={t("accountValue.editNote")}
    >
      <EditOutlined className={`${iconSizeMap[size]} ${iconClassName}`} />
    </button>
  );
}
