/** Newfound's mark: a line of growing days that starts at the amber spark. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
      <circle className="fill-spark" cx="5.5" cy="24.5" r="3" />
      <g className="fill-blue-light">
        <rect x="11" y="17" width="5" height="10.5" rx="2.5" />
        <rect x="18.5" y="11" width="5" height="16.5" rx="2.5" />
        <rect x="26" y="4" width="5" height="23.5" rx="2.5" />
      </g>
    </svg>
  );
}

/** From akalstack.com's logo/mark-on-dark.svg. */
export function AkalstackMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true">
      <g className="fill-blue-light">
        <rect x="24" y="17" width="16" height="8.5" rx="4.25" />
        <rect x="17" y="29" width="30" height="8.5" rx="4.25" />
        <rect x="10" y="41" width="19" height="8.5" rx="4.25" />
        <rect x="35" y="41" width="19" height="8.5" rx="4.25" />
      </g>
      <circle className="fill-spark" cx="32" cy="11.25" r="3.75" />
    </svg>
  );
}
