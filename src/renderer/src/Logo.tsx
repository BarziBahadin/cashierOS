import logoUrl from "../../../image-round.png";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`brand-mark ${className}`.trim()}>
      <img src={logoUrl} alt="cashierOS logo" />
    </span>
  );
}
