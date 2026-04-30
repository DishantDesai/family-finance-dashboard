import { useEffect, useRef, useState } from "react";
import { Picker } from "emoji-mart";
import data from "@emoji-mart/data";
import { Smile } from "lucide-react";

interface EmojiPickerProps {
  value: string;
  onChange: (emoji: string) => void;
  placement?: "bottom-left" | "bottom-right" | "top-left" | "top-right";
}

export function EmojiPicker({ value, onChange, placement = "bottom-left" }: EmojiPickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const pickerContainerRef = useRef<HTMLDivElement>(null);
  // Keep latest handler in ref so the Picker instance (created once) always calls the current version
  const handlerRef = useRef<(emoji: string) => void>(() => {});
  handlerRef.current = (emoji: string) => {
    onChange(emoji);
    setOpen(false);
  };

  // Mount the vanilla Picker into pickerContainerRef once per open
  useEffect(() => {
    if (!open || !pickerContainerRef.current) return;
    // Clear previous mount (StrictMode double-invoke guard)
    pickerContainerRef.current.innerHTML = "";
    new Picker({
      ref: pickerContainerRef,
      data,
      onEmojiSelect: (e: { native: string }) => handlerRef.current(e.native),
      theme: "light",
      set: "native",
      previewPosition: "none",
      skinTonePosition: "none",
      navPosition: "top",
      perLine: 9,
      maxFrequentRows: 2,
    });
  }, [open]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const popoverClass = {
    "bottom-left":  "top-full left-0 mt-2",
    "bottom-right": "top-full right-0 mt-2",
    "top-left":     "bottom-full left-0 mb-2",
    "top-right":    "bottom-full right-0 mb-2",
  }[placement];

  return (
    <div ref={containerRef} className="relative inline-block">
      {/* Trigger */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={[
          "h-10 w-10 rounded-xl border-2 flex items-center justify-center text-xl transition-all",
          open
            ? "border-indigo-400 bg-indigo-50 shadow-sm"
            : "border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50",
        ].join(" ")}
        aria-label={value ? `Emoji: ${value}` : "Pick emoji"}
        title="Pick emoji"
      >
        {value ? <span>{value}</span> : <Smile className="h-5 w-5 text-slate-300" />}
      </button>

      {/* Popover */}
      {open && (
        <div className={`absolute z-50 ${popoverClass} shadow-2xl rounded-2xl overflow-hidden`}>
          <div ref={pickerContainerRef} />
        </div>
      )}
    </div>
  );
}
