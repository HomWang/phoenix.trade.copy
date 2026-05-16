import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";

export const createLeverageAtom = (symbol: string) => {
  const key = `trading_${symbol}_leverage`;
  const base = atomWithStorage<number>(key, 20);

  const validated = atom(
    get => {
      const val = get(base);
      if (typeof val !== "number" || isNaN(val) || val < 1 || val > 125)
        return 20;
      return val;
    },
    (get, set, update: number) => {
      const newVal = Math.max(1, Math.min(125, update));
      set(base, newVal);
    }
  );

  return validated;
};

export default createLeverageAtom;
