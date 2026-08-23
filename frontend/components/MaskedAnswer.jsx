export default function MaskedAnswer({ mask, size = "sm" }) {
  if (!mask) return null;
  const dims = size === "lg"
    ? { blank: "h-6 w-4", gap: "w-3", text: "text-lg" }
    : { blank: "h-3.5 w-2.5", gap: "w-1.5", text: "text-xs" };
  return (
    <span className="inline-flex flex-wrap items-end gap-[3px] align-middle">
      {mask.split("").map((ch, i) =>
        ch === " " ? <span key={i} className={dims.gap} /> :
        ch === "_" ? (
          <span key={i} className={`relative inline-block ${dims.blank}`}>
            <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-amber/80" />
          </span>
        ) : <span key={i} className={`font-mono ${dims.text} text-amber-700`}>{ch}</span>
      )}
    </span>
  );
}