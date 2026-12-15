import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useData } from "../lib/data";
import type { Index } from "../lib/stats";
import type { Scope, TeamData, Tier } from "../lib/types";
import { Icon } from "./Icon";

/* ---------------- Page frame ---------------- */

export function PageHead({ eyebrow, title, sub, actions }: { eyebrow?: ReactNode; title: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="page-head">
      <div className="titles">
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {sub && <p className="muted">{sub}</p>}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </header>
  );
}

export function Skeleton({ h = 16, w = "100%", style }: { h?: number; w?: number | string; style?: React.CSSProperties }) {
  return <div className="skeleton" style={{ height: h, width: w, ...style }} />;
}

export function PageSkeleton() {
  return (
    <div className="page" aria-busy="true" aria-label="Loading">
      <div style={{ marginBottom: 26 }}>
        <Skeleton h={12} w={120} />
        <Skeleton h={44} w="min(420px, 80%)" style={{ marginTop: 12 }} />
      </div>
      <div className="grid grid-kpi">
        {[0, 1, 2, 3].map((i) => (
          <div className="card" key={i}>
            <Skeleton h={10} w="50%" />
            <Skeleton h={36} w="70%" style={{ marginTop: 12 }} />
          </div>
        ))}
      </div>
      <div className="grid grid-2 section">
        {[0, 1].map((i) => (
          <div className="card" key={i}>
            <Skeleton h={14} w="40%" />
            {[0, 1, 2, 3].map((j) => (
              <Skeleton key={j} h={18} style={{ marginTop: 14 }} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Empty({ icon = "inbox", title, children, action }: { icon?: string; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <Icon name={icon} />
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="error-box" role="alert">
      <Icon name="alert" />
      <div className="stack" style={{ gap: 8 }}>
        <span>{message}</span>
        {onRetry && (
          <div>
            <button className="btn btn-sm" onClick={onRetry}>
              Try again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Renders loading / error states until team data is available. */
export function DataGate({ children }: { children: (t: { data: TeamData; idx: Index }) => ReactNode }) {
  const { data, idx, loading, error, refresh } = useData();
  if (data && idx) return <>{children({ data, idx })}</>;
  if (loading) return <PageSkeleton />;
  return (
    <div className="page">
      <ErrorBox message={error ?? "Couldn't load team data."} onRetry={() => void refresh()} />
    </div>
  );
}

/* ---------------- Modal & confirm ---------------- */

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.querySelector<HTMLElement>("input, select, textarea, button.btn-primary")?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? "wide" : ""}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            <Icon name="x" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

interface ConfirmOpts {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
}
type ConfirmFn = (o: ConfirmOpts) => Promise<boolean>;
const ConfirmCtx = createContext<ConfirmFn>(async () => false);

interface Toast {
  id: number;
  text: string;
  error?: boolean;
}
const ToastCtx = createContext<(text: string, error?: boolean) => void>(() => {});

export function UiProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const confirm = useCallback<ConfirmFn>((o) => new Promise((resolve) => setPending({ ...o, resolve })), []);
  const toast = useCallback((text: string, error?: boolean) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, error }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const close = (v: boolean) => {
    pending?.resolve(v);
    setPending(null);
  };

  return (
    <ConfirmCtx.Provider value={confirm}>
      <ToastCtx.Provider value={toast}>
        {children}
        {pending && (
          <Modal title={pending.title} onClose={() => close(false)}>
            <div className="muted">{pending.message}</div>
            <div className="form-actions">
              <button className="btn btn-ghost" onClick={() => close(false)}>
                Cancel
              </button>
              <button className={`btn ${pending.danger ? "btn-danger-solid" : "btn-primary"}`} onClick={() => close(true)} autoFocus>
                {pending.confirmLabel ?? "Confirm"}
              </button>
            </div>
          </Modal>
        )}
        <div className="toast-stack" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast ${t.error ? "error" : ""}`}>
              {t.text}
            </div>
          ))}
        </div>
      </ToastCtx.Provider>
    </ConfirmCtx.Provider>
  );
}

export const useConfirm = () => useContext(ConfirmCtx);
export const useToast = () => useContext(ToastCtx);

/** Wraps an async mutation with busy state, error toast and data refresh. */
export function useAction() {
  const { refresh } = useData();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async (fn: () => Promise<unknown>, success?: string): Promise<boolean> => {
      setBusy(true);
      try {
        await fn();
        await refresh();
        if (success) toast(success);
        return true;
      } catch (e) {
        toast((e as Error).message, true);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [refresh, toast],
  );
  return { busy, run };
}

/* ---------------- Small pieces ---------------- */

export function Seg<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ScopeToggle({ value, onChange }: { value: Scope; onChange: (s: Scope) => void }) {
  return (
    <Seg
      label="Match type"
      value={value}
      onChange={onChange}
      options={[
        { value: "all", label: "All" },
        { value: "scrim", label: "Scrims" },
        { value: "gameday", label: "Gamedays" },
      ]}
    />
  );
}

export function TierBadge({ tier, mult }: { tier: Tier | string; mult?: number }) {
  return (
    <span className="row" style={{ gap: 6, display: "inline-flex" }} title={`Tier ${tier}${mult ? ` · ×${mult}` : ""}`}>
      <span className={`tier tier-${tier}`} aria-label={`Tier ${tier}`}>
        {tier}
      </span>
      {mult !== undefined && <span className="mono small dim">×{mult}</span>}
    </span>
  );
}

export function ResultBadge({ result }: { result: "W" | "L" | "D" | null }) {
  const label = result === "W" ? "Win" : result === "L" ? "Loss" : result === "D" ? "Draw" : "No result";
  return (
    <span className={`res res-${result ?? "none"}`} title={label} aria-label={label}>
      {result ?? "–"}
    </span>
  );
}

/** Raw and tier-weighted value side by side. */
export function Pair({ raw, weighted }: { raw: string; weighted: string }) {
  return (
    <span className="pair">
      <span className="r num" title="Raw">{raw}</span>
      <span className="dim">/</span>
      <span className="w num" title="Tier-weighted">{weighted}</span>
    </span>
  );
}

export function RawWtdLegend() {
  return (
    <span className="legend" style={{ margin: 0 }}>
      <span>
        <span className="swatch" style={{ background: "var(--series-raw)", marginRight: 6 }} />
        Raw
      </span>
      <span>
        <span className="swatch" style={{ background: "var(--series-wtd)", marginRight: 6 }} />
        Tier-weighted
      </span>
    </span>
  );
}

export function Initials({ name, lg }: { name: string; lg?: boolean }) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0])
    .join("");
  return <span className={`avatar ${lg ? "lg" : ""}`}>{letters || "?"}</span>;
}
