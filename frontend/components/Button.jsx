export default function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100";
  const variants = {
    primary: "bg-amber text-ink hover:bg-amber-soft",
    secondary: "bg-panel-alt text-ink border border-border hover:border-amber",
    ghost: "bg-transparent text-muted hover:text-ink",
    danger: "bg-transparent text-danger border border-danger/60 hover:bg-danger/10",
    chip: "rounded-full bg-panel-alt border border-border px-4 py-1.5 text-xs font-medium hover:border-teal hover:text-teal",
  };
  return (
    <button className={`${base} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}
