import { useActionState } from "react";
import { motion } from "motion/react";
import { KeyRound, Loader2 } from "lucide-react";
import { createApi, type Connection } from "../lib/api";
import { Logo } from "./Logo";

interface ConnectScreenProps {
  onConnected: (c: Connection) => void;
}

const DEFAULT_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4100";

export function ConnectScreen({ onConnected }: ConnectScreenProps) {
  const [error, connect, pending] = useActionState(async (_prev: string | null, form: FormData) => {
    const connection = {
      apiUrl: String(form.get("apiUrl") ?? "").trim(),
      apiKey: String(form.get("apiKey") ?? "").trim(),
    };
    try {
      await createApi(connection).whoami();
      onConnected(connection);
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : "Could not connect";
    }
  }, null);

  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <motion.form
        action={connect}
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 26 }}
        className="glass w-full max-w-sm space-y-5 rounded-2xl p-7"
      >
        <div className="flex items-center gap-3">
          <Logo className="size-9" />
          <div>
            <h1 className="text-lg font-semibold text-white">Projectboard</h1>
            <p className="text-xs text-slate-400">Connect to your workspace</p>
          </div>
        </div>
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-400">API URL</span>
          <input name="apiUrl" defaultValue={DEFAULT_URL} className="field" required />
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-400">API key</span>
          <input name="apiKey" type="password" placeholder="pb_…" className="field font-mono" required autoFocus />
        </label>
        {error && (
          <p role="alert" className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-300 ring-1 ring-rose-400/20">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending} className="btn-primary w-full py-2">
          {pending ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
          Connect
        </button>
        <p className="text-[11px] leading-relaxed text-slate-500">
          Create a key with <code className="text-slate-400">npm run create-key</code> in the server package. It's stored in
          this browser only.
        </p>
      </motion.form>
    </main>
  );
}
