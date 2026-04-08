interface AvatarProps {
  name: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeClasses = { sm: "h-6 w-6 text-xs", md: "h-8 w-8 text-sm", lg: "h-10 w-10 text-base" };
const colors: Record<string, string> = {
  D: "bg-indigo-100 text-indigo-700 ring-indigo-300",
  J: "bg-pink-100 text-pink-700 ring-pink-300",
  F: "bg-emerald-100 text-emerald-700 ring-emerald-300",
};

export function Avatar({ name, size = "md", className = "" }: AvatarProps) {
  const initial = name.charAt(0).toUpperCase();
  const colorClass = colors[initial] ?? "bg-slate-100 text-slate-600 ring-slate-300";
  return (
    <div
      className={`rounded-full flex items-center justify-center font-semibold ring-2 ${sizeClasses[size]} ${colorClass} ${className}`}
      title={name}
    >
      {initial}
    </div>
  );
}
