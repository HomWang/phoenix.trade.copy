/**
 * 内存优化工具函数
 * 用于防止内存泄漏和优化性能
 */

// 防抖函数，减少频繁的状态更新
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: NodeJS.Timeout | null = null;

  return (...args: Parameters<T>) => {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }

    timeoutId = setTimeout(() => {
      func.apply(null, args);
      timeoutId = null;
    }, delay);
  };
}

// 节流函数，限制函数执行频率
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  delay: number
): (...args: Parameters<T>) => void {
  let lastCall = 0;
  let timeoutId: NodeJS.Timeout | null = null;

  return (...args: Parameters<T>) => {
    const now = Date.now();

    if (now - lastCall >= delay) {
      lastCall = now;
      func.apply(null, args);
    } else if (!timeoutId) {
      timeoutId = setTimeout(
        () => {
          lastCall = Date.now();
          func.apply(null, args);
          timeoutId = null;
        },
        delay - (now - lastCall)
      );
    }
  };
}

// 批量状态更新，减少重新渲染次数
export function batchStateUpdate<T>(
  items: T[],
  updateFn: (item: T) => T,
  compareFn?: (oldItem: T, newItem: T) => boolean
): T[] {
  let hasChanges = false;
  const updatedItems = items.map(item => {
    const updated = updateFn(item);
    if (compareFn ? !compareFn(item, updated) : item !== updated) {
      hasChanges = true;
    }
    return updated;
  });

  return hasChanges ? updatedItems : items;
}

// 清理对象引用，帮助垃圾回收
export function cleanupObjectRefs<T extends Record<string, any>>(obj: T): void {
  Object.keys(obj).forEach(key => {
    if (obj[key] && typeof obj[key] === "object") {
      obj[key] = null;
    }
  });
}

// WebSocket消息处理优化
export class WSMessageProcessor {
  private messageQueue: any[] = [];
  private processing = false;
  private batchSize = 10;
  private processingDelay = 16; // ~60fps

  constructor(
    private processor: (messages: any[]) => void,
    options?: { batchSize?: number; processingDelay?: number }
  ) {
    if (options?.batchSize) this.batchSize = options.batchSize;
    if (options?.processingDelay)
      this.processingDelay = options.processingDelay;
  }

  addMessage(message: any): void {
    this.messageQueue.push(message);
    this.scheduleProcessing();
  }

  private scheduleProcessing(): void {
    if (this.processing) return;

    this.processing = true;
    setTimeout(() => {
      this.processMessages();
    }, this.processingDelay);
  }

  private processMessages(): void {
    const messages = this.messageQueue.splice(0, this.batchSize);
    if (messages.length > 0) {
      this.processor(messages);
    }

    this.processing = false;

    // 如果还有消息，继续处理
    if (this.messageQueue.length > 0) {
      this.scheduleProcessing();
    }
  }

  clear(): void {
    this.messageQueue = [];
    this.processing = false;
  }
}

// 内存使用监控
export class MemoryMonitor {
  private static instance: MemoryMonitor;
  private observers: Map<string, () => void> = new Map();

  static getInstance(): MemoryMonitor {
    if (!MemoryMonitor.instance) {
      MemoryMonitor.instance = new MemoryMonitor();
    }
    return MemoryMonitor.instance;
  }

  // 监控内存使用
  observe(name: string, cleanup: () => void): void {
    this.observers.set(name, cleanup);
  }

  // 清理特定监控
  cleanup(name: string): void {
    const cleanup = this.observers.get(name);
    if (cleanup) {
      cleanup();
      this.observers.delete(name);
    }
  }

  // 清理所有监控
  cleanupAll(): void {
    this.observers.forEach(cleanup => cleanup());
    this.observers.clear();
  }

  // 获取内存信息（仅在开发环境）
  getMemoryInfo(): any {
    if (process.env.NODE_ENV === "development" && (performance as any).memory) {
      return (performance as any).memory;
    }
    return null;
  }
}
