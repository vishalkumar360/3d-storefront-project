import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

const KEY = "lt-bag-v1";

type BagCtx = {
  ids: number[];
  has: (id: number) => boolean;
  add: (id: number) => void;
  remove: (id: number) => void;
  removeMany: (ids: number[]) => void;
  clear: () => void;
  open: boolean;
  setOpen: (v: boolean) => void;
  /** Bumps each time something is added, so the bag button can tick. */
  pulse: number;
};

const Ctx = createContext<BagCtx | null>(null);

function read(): number[] {
  try {
    const raw = localStorage.getItem(KEY);
    const v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v.filter(n => Number.isInteger(n)) : [];
  } catch {
    return [];
  }
}

export function BagProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<number[]>(() => (typeof window === "undefined" ? [] : read()));
  const [open, setOpen] = useState(false);
  const [pulse, setPulse] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(ids));
    } catch {
      /* private mode */
    }
  }, [ids]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === KEY && setIds(read());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const add = useCallback((id: number) => {
    setIds(cur => (cur.includes(id) ? cur : [...cur, id]));
    setPulse(p => p + 1);
  }, []);
  const remove = useCallback((id: number) => setIds(cur => cur.filter(x => x !== id)), []);
  const removeMany = useCallback((list: number[]) => setIds(cur => cur.filter(x => !list.includes(x))), []);
  const clear = useCallback(() => setIds([]), []);

  const value = useMemo<BagCtx>(
    () => ({ ids, has: id => ids.includes(id), add, remove, removeMany, clear, open, setOpen, pulse }),
    [ids, add, remove, removeMany, clear, open, pulse],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useBag() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useBag outside BagProvider");
  return v;
}
