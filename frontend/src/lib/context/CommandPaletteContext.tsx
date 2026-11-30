import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { LucideIcon } from "lucide-react";

export interface Command {
  id: string;
  label: string;
  section?: string;
  icon?: LucideIcon;
  keywords?: string[];
  perform: () => void;
}

interface CommandPaletteCtx {
  commands: Command[];
  registerCommand: (command: Command) => void;
  unregisterCommand: (id: string) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
}

const CommandPaletteContext = createContext<CommandPaletteCtx>({
  commands: [],
  registerCommand: () => {},
  unregisterCommand: () => {},
  open: false,
  setOpen: () => {},
});

export function CommandPaletteProvider({ children }: { children: ReactNode }) {
  const [registry, setRegistry] = useState<Map<string, Command>>(() => new Map());
  const [open, setOpen] = useState(false);

  const registerCommand = useCallback((command: Command) => {
    setRegistry((prev) => {
      const next = new Map(prev);
      next.set(command.id, command);
      return next;
    });
  }, []);

  const unregisterCommand = useCallback((id: string) => {
    setRegistry((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Map(prev);
      next.delete(id);
      return next;
    });
  }, []);

  // ⌘K / Ctrl+K toggles the palette from anywhere; Escape closes it.
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const commands = useMemo(() => Array.from(registry.values()), [registry]);

  return (
    <CommandPaletteContext.Provider
      value={{ commands, registerCommand, unregisterCommand, open, setOpen }}
    >
      {children}
    </CommandPaletteContext.Provider>
  );
}

export function useCommandPalette() {
  return useContext(CommandPaletteContext);
}

/**
 * Register a command for the lifetime of the calling component.
 * Auto-unregisters on unmount (or if the command's id changes), mirroring
 * useRegisterQuickAdd's lifecycle pattern.
 */
export function useRegisterCommand(command: Command) {
  const { registerCommand, unregisterCommand } = useCommandPalette();
  useEffect(() => {
    registerCommand(command);
    return () => unregisterCommand(command.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [command.id]);
}
