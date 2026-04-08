const EMOJI_LIST = [
  "🛒","🏠","⚡","🚗","🍽️","🎬","💊","🛍️","❤️","📦",
  "✈️","🏖️","🎓","🏋️","🐾","🌱","💻","🎮","📱","🏦",
  "🎁","💼","📈","🍕","☕","🚌","⛽","🎯","💰","🔧",
  "🏥","💈","🎪","🛺","🧾","🏗️","🎻","🌊","🧘","🚀",
];

interface EmojiPickerProps {
  value: string;
  onChange: (emoji: string) => void;
}

export function EmojiPicker({ value, onChange }: EmojiPickerProps) {
  return (
    <div className="grid grid-cols-8 gap-1 p-2 bg-slate-50 rounded-lg border border-slate-200 max-h-40 overflow-y-auto">
      {EMOJI_LIST.map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => onChange(emoji)}
          className={[
            "text-xl p-1.5 rounded-md transition hover:bg-slate-200",
            value === emoji ? "bg-indigo-100 ring-2 ring-indigo-400" : "",
          ].join(" ")}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}
