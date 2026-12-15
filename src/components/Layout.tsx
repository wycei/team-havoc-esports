import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useAuth, useMe } from "../lib/auth";
import { Icon } from "./Icon";
import { Brand, Logo } from "./Logo";
import { Initials } from "./ui";

interface NavItem {
  to: string;
  label: string;
  icon: string;
  admin?: boolean;
}

const MAIN: NavItem[] = [
  { to: "/", label: "Dashboard", icon: "home" },
  { to: "/roster", label: "Roster", icon: "users" },
  { to: "/scrims", label: "Scrim Booking", icon: "calendar" },
  { to: "/results", label: "Scrim Results", icon: "swords" },
  { to: "/gamedays", label: "Gameday Booking", icon: "calendar" },
  { to: "/gameday-results", label: "Gameday Results", icon: "trophy" },
];
const ANALYTICS: NavItem[] = [
  { to: "/leaderboard", label: "Leaderboard", icon: "chart" },
  { to: "/maps", label: "Map Analytics", icon: "map" },
  { to: "/opponents", label: "Opponents", icon: "shield" },
  { to: "/stratbook", label: "Stratbook", icon: "book" },
];
const ADMIN: NavItem[] = [
  { to: "/stats-entry", label: "Stats Entry", icon: "grid", admin: true },
  { to: "/admin", label: "Admin", icon: "cog", admin: true },
];

function Links({ items }: { items: NavItem[] }) {
  return (
    <div className="nav-list">
      {items.map((i) => (
        <NavLink key={i.to} to={i.to} end={i.to === "/"} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
          <Icon name={i.icon} />
          {i.label}
        </NavLink>
      ))}
    </div>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const me = useMe();
  const { logout } = useAuth();
  const isAdmin = me.accessRole === "admin";
  const [sheet, setSheet] = useState(false);
  const loc = useLocation();
  useEffect(() => setSheet(false), [loc.pathname]);
  useEffect(() => window.scrollTo(0, 0), [loc.pathname]);

  const name = me.ign || me.displayName;

  return (
    <div className="shell">
      <aside className="sidebar" aria-label="Main navigation">
        <NavLink to="/" className="brand" aria-label="Team Havoc home">
          <Brand />
        </NavLink>
        <nav>
          <div className="nav-section">
            <div className="nav-section-label">Team</div>
            <Links items={MAIN} />
          </div>
          <div className="nav-section">
            <div className="nav-section-label">Intel</div>
            <Links items={ANALYTICS} />
          </div>
          {isAdmin && (
            <div className="nav-section">
              <div className="nav-section-label">Admin</div>
              <Links items={ADMIN} />
            </div>
          )}
        </nav>
        <div className="sidebar-foot">
          <NavLink to="/me" className="me-chip">
            <Initials name={name} />
            <span style={{ minWidth: 0 }}>
              <div className="truncate" style={{ fontWeight: 600 }}>{name}</div>
              <div className="small dim">{isAdmin ? "Admin" : me.rosterRole === "sub" ? "Sub" : "Core"} · My profile</div>
            </span>
          </NavLink>
          <button className="btn btn-ghost btn-sm" onClick={() => void logout()} style={{ justifyContent: "flex-start" }}>
            <Icon name="logout" /> Log out
          </button>
        </div>
      </aside>

      <header className="mobile-top">
        <NavLink to="/" className="brand" aria-label="Team Havoc home">
          <Logo size={34} />
          <span className="brand-name" style={{ fontSize: "1.2rem" }}>
            Team <span>Havoc</span>
          </span>
        </NavLink>
        <NavLink to="/me" aria-label="My profile" style={{ textDecoration: "none" }}>
          <Initials name={name} />
        </NavLink>
      </header>

      <main className="main" id="main">
        {children}
      </main>

      <nav className="bottom-nav" aria-label="Quick navigation">
        <NavLink to="/" end>
          <Icon name="home" />
          Home
        </NavLink>
        <NavLink to="/scrims">
          <Icon name="calendar" />
          Scrims
        </NavLink>
        <NavLink to="/results">
          <Icon name="swords" />
          Results
        </NavLink>
        <NavLink to="/leaderboard">
          <Icon name="chart" />
          Stats
        </NavLink>
        <button onClick={() => setSheet(true)} aria-haspopup="dialog">
          <Icon name="menu" />
          More
        </button>
      </nav>

      {sheet && (
        <>
          <div className="sheet-backdrop" onClick={() => setSheet(false)} />
          <div className="sheet" role="dialog" aria-label="All pages">
            <div className="row between" style={{ marginBottom: 12 }}>
              <span className="eyebrow">Navigate</span>
              <button className="btn btn-ghost btn-sm" onClick={() => setSheet(false)} aria-label="Close menu">
                <Icon name="x" />
              </button>
            </div>
            <Links items={[...MAIN, ...ANALYTICS, ...(isAdmin ? ADMIN : [])]} />
            <div className="divider" />
            <div className="row between">
              <NavLink to="/me" className="btn btn-sm">
                <Icon name="user" /> My profile
              </NavLink>
              <button className="btn btn-ghost btn-sm" onClick={() => void logout()}>
                <Icon name="logout" /> Log out
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
