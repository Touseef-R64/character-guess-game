export default function RedactedBar({ wide = false }) {
  return (
    <span
      className={`redacted-bar ${wide ? "w-32" : "w-24"}`}
      role="img"
      aria-label="hidden — you can't see your own identity"
    />
  );
}
