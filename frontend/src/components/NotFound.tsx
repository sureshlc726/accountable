import { Link } from "react-router";

export function NotFound({ what = "Page" }: { what?: string }) {
  return (
    <div className="panel" style={{ textAlign: "center", padding: "48px 24px" }}>
      <h1>{what} not found</h1>
      <p className="muted" style={{ margin: "10px 0 18px", fontFamily: "var(--font-serif)", fontSize: 18 }}>
        It may have been deleted, or the link is wrong.
      </p>
      <Link to="/" className="btn">
        Go to the dashboard
      </Link>
    </div>
  );
}
