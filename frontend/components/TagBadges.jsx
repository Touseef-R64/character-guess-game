export default function TagBadges({ tags, size = "sm" }) {
  if (!tags || tags.length === 0) return null;
  const cls = size === "lg" ? "px-2.5 py-1 text-xs" : "px-1.5 py-0.5 text-[10px]";
  return (
    <span className="inline-flex flex-wrap gap-1">
      {tags.map((tag) => (
        <span
          key={tag}
           className={`rounded-full border border-teal/40 bg-teal/10 font-semibold uppercase tracking-wide text-teal-700 ${cls}`}
        >
          {tag}
        </span>
      ))}
    </span>
  );
}