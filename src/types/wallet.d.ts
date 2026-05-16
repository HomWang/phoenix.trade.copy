// 扩展 Window 接口以支持各种钱包
declare global {
  interface Window {
    ethereum?: {
      isMetaMask?: boolean;
      isCoinbaseWallet?: boolean;
      isBinance?: boolean;
      isOKExWallet?: boolean;
      request?: (request: { method: string; params?: any[] }) => Promise<any>;
      on?: (event: string, handler: (...args: any[]) => void) => void;
      removeListener?: (
        event: string,
        handler: (...args: any[]) => void
      ) => void;
    };
    okxwallet?: any;
    BinanceChain?: any;
  }
}

export {};
