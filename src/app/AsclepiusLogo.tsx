interface AsclepiusLogoProps {
  className?: string;
}

/**
 * Brand isotipo: Rod of Asclepius (Bastão de Asclépio) inside the rounded
 * graphite squircle emblem matching the desktop executable icon.
 */
export function AsclepiusLogo({ className = "h-9 w-9" }: AsclepiusLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="24"
        y="24"
        width="464"
        height="464"
        rx="100"
        fill="var(--brand-icon-bg)"
        stroke="var(--brand-icon-border)"
        strokeWidth="8"
      />
      <circle
        cx="256"
        cy="256"
        r="180"
        fill="none"
        stroke="var(--brand-icon-ring)"
        strokeWidth="8"
      />
      <rect
        x="226"
        y="100"
        width="60"
        height="22"
        fill="var(--brand-icon-staff)"
      />
      <rect
        x="243"
        y="122"
        width="26"
        height="279"
        fill="var(--brand-icon-staff)"
      />
      <path
        d="M 206 160.5 C 225 133.5 288.5 140.5 293 167 S 215 204 219 234 S 290 269.5 295.5 298.5 S 242 338 228 363"
        fill="none"
        stroke="var(--brand-icon-serpent)"
        strokeWidth="32"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="202.5" cy="162.5" r="19.3" fill="var(--brand-icon-serpent)" />
    </svg>
  );
}
