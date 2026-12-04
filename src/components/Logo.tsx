// شعار الشركة نفسه المستخدم في الموقع (SVG) — معرّف التدرّج فريد لكل نسخة
export function LogoMark({ id = "lg", className }: { id?: string; className?: string }) {
  const g = `url(#${id})`;
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#C9A574" />
          <stop offset=".55" stopColor="#A67C4E" />
          <stop offset="1" stopColor="#6B4A2B" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="116" height="116" rx="26" fill="none" stroke={g} strokeWidth="2.5" />
      <path d="M30 80V52L48 44V80Z" fill={g} />
      <path d="M54 80V20L76 32V80Z" fill="none" stroke={g} strokeWidth="3" strokeLinejoin="round" />
      <line x1="65" y1="26" x2="65" y2="80" stroke={g} strokeWidth="2" />
      <path d="M82 80V56L92 60V80Z" fill={g} />
      <line x1="34" y1="58" x2="44" y2="54" stroke="#C9A574" strokeWidth="2" strokeLinecap="round" />
      <line x1="34" y1="66" x2="44" y2="63" stroke="#C9A574" strokeWidth="2" strokeLinecap="round" />
      <line x1="34" y1="74" x2="44" y2="72" stroke="#C9A574" strokeWidth="2" strokeLinecap="round" />
      <line x1="24" y1="85" x2="96" y2="85" stroke={g} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M28 95 q6 -5 12 0 t12 0 t12 0 t12 0 t12 0 t12 0" fill="none" stroke={g} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M40 104 q5 -4 10 0 t10 0 t10 0 t10 0" fill="none" stroke="#C9A574" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
