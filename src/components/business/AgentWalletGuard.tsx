import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAtom, useAtomValue } from "jotai";
import { useAccount } from "wagmi";
import {
  agentWalletReadyAtom,
  authTokenAtom,
  isLoggedInAtom,
  selectedExchangeAtom,
  userWalletAddressAtom,
} from "@/stores";
import { useAgentWalletList } from "@/hooks/useAgentWalletList";

interface AgentWalletGuardProps {
  showBanner?: boolean;
  onOpenAgentWalletModal?: () => void;
  children?: (options: {
    ensureAgentReady: (onReady: () => void) => void;
    agentWalletReady: boolean;
    isLoggedIn: boolean;
  }) => React.ReactNode;
}

export default function AgentWalletGuard({
  showBanner = true,
  onOpenAgentWalletModal,
  children,
}: AgentWalletGuardProps) {
  const { t } = useTranslation();
  const { isConnected } = useAccount();
  const userWalletAddress = useAtomValue(userWalletAddressAtom);
  const selectedExchange = useAtomValue(selectedExchangeAtom);
  const authToken = useAtomValue(authTokenAtom);
  const isLoggedIn = useAtomValue(isLoggedInAtom);
  const [agentWalletReady, setAgentWalletReady] = useAtom(agentWalletReadyAtom);

  const { data: agentWalletList } = useAgentWalletList(
    isConnected && !!userWalletAddress && !!authToken,
    userWalletAddress || authToken
  );

  useEffect(() => {
    if (!isConnected) {
      setAgentWalletReady(false);
      return;
    }

    if (!userWalletAddress || !authToken) {
      setAgentWalletReady(false);
      return;
    }

    if (agentWalletList && Array.isArray(agentWalletList)) {
      const currentExchangeAgent = agentWalletList.find(
        item => item.exchange === selectedExchange
      );

      if (currentExchangeAgent && currentExchangeAgent.api_key) {
        const isExpired = currentExchangeAgent.expired
          ? Date.now() > currentExchangeAgent.expired
          : false;

        if (!isExpired) {
          setAgentWalletReady(true);
          return;
        }
      }
    }

    setAgentWalletReady(false);
  }, [
    isConnected,
    userWalletAddress,
    authToken,
    agentWalletList,
    selectedExchange,
    setAgentWalletReady,
  ]);

  const ensureAgentReady = (onReady: () => void) => {
    if (!isLoggedIn) return;
    if (selectedExchange !== "hyperliquid") {
      onReady();
      return;
    }
    if (!agentWalletReady) {
      onOpenAgentWalletModal?.();
      return;
    }
    onReady();
  };

  return (
    <>
      {showBanner &&
        isLoggedIn &&
        selectedExchange === "hyperliquid" &&
        !agentWalletReady && (
          <div className="border-border-primary border-b bg-yellow-500/10 px-4 py-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-fs12 text-yellow-500">
                  ⚠️ {t("trading.agentWalletNotReady")}
                </span>
              </div>
              <button
                onClick={() => onOpenAgentWalletModal?.()}
                className="text-fs12 cursor-pointer rounded bg-yellow-500 px-2 py-1 text-black hover:bg-yellow-400"
              >
                {t("trading.setupAgent")}
              </button>
            </div>
          </div>
        )}
      {children
        ? children({ ensureAgentReady, agentWalletReady, isLoggedIn })
        : null}
    </>
  );
}
