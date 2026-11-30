import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Search, CornerDownLeft } from "lucide-react";
import { useCommandPalette, type Command } from "@/lib/context/CommandPaletteContext";

function matches(command: Command, query: string): boolean {
  if (!query) return true;
  const haystack = [command.label, command.section, ...(command.keywords ?? [])]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(query.toLowerCase());
}

export function CommandPalette() {
  const { open, setOpen } = useCommandPalette();

  return (
    <AnimatePresence>
      {open && <CommandPaletteDialog onClose={() => setOpen(false)} />}
    </AnimatePresence>
  );
}

/**
 * Only mounted while the palette is open, so `query`/`activeIndex` state
 * starts fresh on every open — no reset-on-open effect needed.
 */
function CommandPaletteDialog({ onClose }: { onClose: () => void }) {
  const { commands } = useCommandPalette();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => commands.filter((c) => matches(c, query)), [commands, query]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  function runCommand(command: Command) {
    onClose();
    command.perform();
  }

  function handleQueryChange(value: string) {
    setQuery(value);
    setActiveIndex(0);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const command = filtered[activeIndex];
      if (command) runCommand(command);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh] px-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm"
        onClick={onClose}
      />

      <motion.div
        initial={{ opacity: 0, y: -12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -12, scale: 0.98 }}
        transition={{ duration: 0.15 }}
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="relative w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-100">
          <Search className="h-4 w-4 text-slate-400 flex-shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search pages and actions..."
            className="flex-1 text-sm outline-none placeholder:text-slate-400"
            aria-label="Command search"
          />
          <kbd className="text-[10px] font-semibold text-slate-400 border border-slate-200 rounded px-1.5 py-0.5">
            ESC
          </kbd>
        </div>

        <ul className="max-h-80 overflow-y-auto py-2" role="listbox">
          {filtered.length === 0 ? (
            <li className="px-4 py-6 text-sm text-slate-400 text-center">No matches</li>
          ) : (
            filtered.map((command, i) => {
              const Icon = command.icon;
              const active = i === activeIndex;
              return (
                <li key={command.id} role="option" aria-selected={active}>
                  <button
                    type="button"
                    onClick={() => runCommand(command)}
                    onMouseEnter={() => setActiveIndex(i)}
                    className={[
                      "w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left transition-colors",
                      active ? "bg-indigo-50 text-indigo-700" : "text-slate-700",
                    ].join(" ")}
                  >
                    {Icon && <Icon className="h-4 w-4 flex-shrink-0" />}
                    <span className="flex-1">{command.label}</span>
                    {command.section && (
                      <span className="text-xs text-slate-400">{command.section}</span>
                    )}
                    {active && <CornerDownLeft className="h-3.5 w-3.5 text-indigo-400" />}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </motion.div>
    </div>
  );
}
