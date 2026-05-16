import React from "react";

interface TabButtonProps {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}

const TabButton: React.FC<TabButtonProps> = ({
  active,
  onClick,
  children,
  className = "",
}) => {
  return (
    <button
      className={`flex-1 py-2 text-xs transition-colors ${
        active
          ? "border-primary border-b-2 text-white"
          : "text-gray-400 hover:text-gray-300"
      } ${className}`}
      onClick={onClick}
    >
      {children}
    </button>
  );
};

export default TabButton;
