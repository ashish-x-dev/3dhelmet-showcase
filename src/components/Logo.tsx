export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg viewBox="0 0 32 32" className="h-6 w-6" aria-hidden>
        <path d="M16 3 29 29h-6.2L16 15.4 9.2 29H3z" className="fill-apex" />
        <path d="M16 20.5 19.6 29h-7.2z" className="fill-bone" />
      </svg>
      <span className="display-wide text-lg leading-none tracking-[0.28em]">APEX</span>
    </span>
  )
}
