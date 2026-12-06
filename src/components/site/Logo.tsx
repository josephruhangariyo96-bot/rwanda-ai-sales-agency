import { useId } from "react";

export function LogoMark({ className = "size-8" }: { className?: string }) {
  const gradientId = `logo-gradient-${useId().replace(/:/g, "")}`;

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--primary)" />
          <stop offset="1" stopColor="var(--primary-glow)" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="var(--secondary)" />
      <path d="M18 46V18h14a9 9 0 0 1 2 17.8L44 46h-8l-8.6-10H25v10z" fill={`url(#${gradientId})`} />
      <circle cx="46" cy="20" r="4" fill="var(--primary)" />
    </svg>
  );
}
