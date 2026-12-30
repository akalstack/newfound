/** Four ages side by side, the newest widest. Works in one ink on every age colour. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 30 24" aria-hidden="true" fill="currentColor">
      <path d="M0 0h1.5v24H0zM4.5 0h3v24h-3zM10.5 0H16v24h-5.5zM19 0h11v24H19z" />
    </svg>
  );
}
