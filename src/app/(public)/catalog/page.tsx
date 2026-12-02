import Link from "next/link";

export const revalidate = 60;

export default function PublicCatalogPage() {
  return (
    <main className="page-content" style={{ padding: "48px 24px" }}>
      <header className="page-heading">
        <div>
          <h1>Public product catalog</h1>
          <p className="page-description">
            Static-first catalog shell, regenerated every 60 seconds. The public view is
            decoupled from authenticated dashboard data.
          </p>
        </div>
        <Link className="ui-button ui-button--secondary" href="/">Home</Link>
      </header>
      <section className="ui-card" style={{ marginTop: 24 }}>
        <h2>Catalog integration pending</h2>
        <p className="page-description">
          Member 2: connect this ISR page to the approved read-only catalog data source.
          No sample products are shown as persisted inventory.
        </p>
      </section>
    </main>
  );
}
