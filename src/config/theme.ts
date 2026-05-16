/**
 * 主题配置
 */

import type { ThemeConfig } from 'antd';
import { theme } from 'antd';

export type ThemeType = 'light' | 'dark';

export const THEME_KEY = 'app_theme';

/**
 * 主题色配置
 */
export const themeColors: Record<ThemeType, { primary: string; name: string }> = {
  light: {
    primary: '#1890ff',
    name: '浅色',
  },
  dark: {
    primary: '#1890ff',
    name: '深色',
  },
};

/**
 * Antd 主题配置
 */
export const getAntdTheme = (themeType: ThemeType): ThemeConfig => {
  const isDark = themeType === 'dark';

  return {
    token: {
      colorPrimary: themeColors[themeType].primary,
      borderRadius: 6,
    },
    algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
    components: {
      Button: {
        borderRadius: 4,
      },
      Card: {
        borderRadius: 8,
      },
    },
  };
};

/**
 * Tailwind 主题色 CSS 变量
 */
export const getTailwindTheme = (themeType: ThemeType): Record<string, string> => {
  const isDark = themeType === 'dark';

  return {
    '--color-primary': themeColors[themeType].primary,
    '--color-bg-base': isDark ? '#141414' : '#ffffff',
    '--color-text-base': isDark ? '#ffffff' : '#000000',
  };
};
