interface CategoryBadgeProps {
  emoji: string;
  name: string;
  color?: string;
  className?: string;
  subcategory?: string;
}

export function CategoryBadge({ emoji, name, color = "#e2e8f0", className = "", subcategory }: CategoryBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${className}`}
      style={{ backgroundColor: `${color}22`, color: color, border: `1px solid ${color}44` }}
    >
      <span>{emoji}</span>
      {name}
      {subcategory && (
        <>
          <span style={{ opacity: 0.5 }}>/</span>
          <span style={{ opacity: 0.85 }}>{subcategory}</span>
        </>
      )}
    </span>
  );
}
