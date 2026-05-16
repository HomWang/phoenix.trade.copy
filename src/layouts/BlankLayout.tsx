import { Layout } from 'antd';
import { ReactNode } from 'react';

interface BlankLayoutProps {
  children: ReactNode;
}

/**
 * 空白布局 - 无任何装饰
 * 适用于登录、注册等独立页面
 */
export default function BlankLayout({ children }: BlankLayoutProps) {
  return (
    <Layout 
      className="min-h-screen"
      style={{ backgroundColor: '#000000' }}
    >
      {children}
    </Layout>
  );
}
