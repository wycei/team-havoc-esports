/** Placeholder logo area. Replace /public/logo.svg with your own logo (same filename). */
export function Logo({ size = 42 }: { size?: number }) {
  return (
    <div className="logo-slot" style={{ width: size, height: size }}>
      <img src="/logo.svg" alt="Team Havoc logo" />
    </div>
  );
}

export function Brand() {
  return (
    <span className="row" style={{ gap: 12 }}>
      <Logo />
      <span>
        <span className="brand-name">
          Team <span>Havoc</span>
        </span>
        <br />
        <span className="brand-sub">R6 Siege · Ops Hub</span>
      </span>
    </span>
  );
}
