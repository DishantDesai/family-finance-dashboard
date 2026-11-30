export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="pb-logo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#818cf8" />
          <stop offset="1" stopColor="#c084fc" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#pb-logo)" />
      <rect x="7" y="8" width="5" height="16" rx="2" fill="#fff" opacity=".95" />
      <rect x="14" y="8" width="5" height="11" rx="2" fill="#fff" opacity=".75" />
      <rect x="21" y="8" width="5" height="7" rx="2" fill="#fff" opacity=".55" />
    </svg>
  );
}
