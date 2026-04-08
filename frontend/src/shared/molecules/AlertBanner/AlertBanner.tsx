import { AlertTriangle, X } from "lucide-react";
import { useState } from "react";

interface AlertBannerProps {
  variant: "warning" | "danger";
  message: string;
  dismissible?: boolean;
}

const variantClasses = {
  warning: "bg-amber-50 border-amber-300 text-amber-800",
  danger: "bg-rose-50 border-rose-300 text-rose-800",
};

export function AlertBanner({ variant, message, dismissible = true }: AlertBannerProps) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  return (
    <div className={`flex items-center gap-3 px-4 py-3 rounded-lg border ${variantClasses[variant]}`}>
      <AlertTriangle className="h-4 w-4 flex-shrink-0" />
      <p className="text-sm font-medium flex-1">{message}</p>
      {dismissible && (
        <button onClick={() => setDismissed(true)} className="hover:opacity-70 transition">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
