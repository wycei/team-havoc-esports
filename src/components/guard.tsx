import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useMe } from "../lib/auth";
import { Empty } from "./ui";

/** Front-end guard for admin pages. The server enforces the real rules on every request. */
export function AdminOnly({ children }: { children: ReactNode }) {
  const me = useMe();
  if (me.accessRole !== "admin") {
    return (
      <div className="page">
        <Empty icon="shield" title="Admin clearance required." action={<Link className="btn" to="/">Back to dashboard</Link>}>
          This area is for the team Admin only.
        </Empty>
      </div>
    );
  }
  return <>{children}</>;
}
