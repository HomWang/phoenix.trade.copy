declare module "react-grid-layout" {
  import * as React from "react";

  export type Layout = {
    i: string;
    x: number;
    y: number;
    w: number;
    h: number;
    minW?: number;
    minH?: number;
    maxW?: number;
    maxH?: number;
    static?: boolean;
    isDraggable?: boolean;
    isResizable?: boolean;
    resizeHandles?: string[];
  };

  export type Layouts = Record<string, Layout[]>;

  export const Responsive: React.ComponentType<any>;
  export const ResponsiveGridLayout: React.ComponentType<any>;
  export function useContainerWidth(): [
    React.RefObject<HTMLDivElement>,
    number | null,
  ];

  export function WidthProvider<P>(
    component: React.ComponentType<P>
  ): React.ComponentType<P>;

  const ReactGridLayout: React.ComponentType<any>;
  export default ReactGridLayout;
}
