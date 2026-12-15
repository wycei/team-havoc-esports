import { Link } from "react-router-dom";
import { Icon } from "../components/Icon";
import { DataGate, PageHead } from "../components/ui";
import { useMe } from "../lib/auth";

const PLACEHOLDER = "example.com/your-stratbook";

function Inner({ url }: { url: string }) {
  const me = useMe();
  const isAdmin = me.accessRole === "admin";
  const isPlaceholder = !url || url.includes(PLACEHOLDER);
  const safe = /^https?:\/\//i.test(url);
  return (
    <div className="page">
      <PageHead eyebrow="Intel" title="Stratbook" sub="Setups, executes and callouts. Study up before the next scrim." />
      <div className="card accent stratbook-hero">
        <Icon name="book" size={44} />
        <h2 style={{ margin: 0 }}>Team Havoc Stratbook</h2>
        <p className="muted" style={{ maxWidth: "46ch", margin: 0 }}>
          Opens in a new tab. If it asks for access, message the Admin.
        </p>
        {safe && !isPlaceholder ? (
          <a className="btn btn-primary btn-xl" href={url} target="_blank" rel="noopener noreferrer">
            Open stratbook <Icon name="external" />
          </a>
        ) : (
          <button className="btn btn-xl" disabled>
            Stratbook link coming soon
          </button>
        )}
        {isAdmin && isPlaceholder && (
          <div className="notice">
            The stratbook link is still the placeholder. Set it in <Link to="/admin">Admin → Settings</Link>.
          </div>
        )}
      </div>
    </div>
  );
}

export default function Stratbook() {
  return <DataGate>{({ data }) => <Inner url={data.settings.stratbook_url ?? ""} />}</DataGate>;
}
