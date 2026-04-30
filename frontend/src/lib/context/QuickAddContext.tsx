import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

interface QuickAddCtx {
  register: (handler: () => void) => void;
  unregister: () => void;
  trigger: (() => void) | null;
}

const QuickAddContext = createContext<QuickAddCtx>({
  register: () => {},
  unregister: () => {},
  trigger: null,
});

export function QuickAddProvider({ children }: { children: ReactNode }) {
  const [trigger, setTrigger] = useState<(() => void) | null>(null);

  const register = useCallback((handler: () => void) => {
    // Wrap in a function to bypass setState's "if function, call it" semantics
    setTrigger(() => handler);
  }, []);

  const unregister = useCallback(() => {
    setTrigger(null);
  }, []);

  return (
    <QuickAddContext.Provider value={{ register, unregister, trigger }}>
      {children}
    </QuickAddContext.Provider>
  );
}

export function useQuickAdd() {
  return useContext(QuickAddContext);
}

/**
 * Pages call this with their "open add form" handler.
 * Auto-unregisters on unmount so other pages fall back to the multi-option FAB.
 */
export function useRegisterQuickAdd(handler: () => void) {
  const { register, unregister } = useQuickAdd();
  useEffect(() => {
    register(handler);
    return () => unregister();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
