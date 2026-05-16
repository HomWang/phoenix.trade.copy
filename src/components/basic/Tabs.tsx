import React from "react";

interface TabsProps {
  children: React.ReactNode;
  className?: string;
}

const Tabs: React.FC<TabsProps> = ({ children, className = "" }) => {
  return (
    <div className={`flex border-b border-gray-700 ${className}`}>
      {children}
    </div>
  );
};

export default Tabs;
