import Link from "next/link";

export default function HomePage() {
  return (
    <main className="page-content" style={{ padding: "64px 24px" }}>
      <header className="page-heading">
        <div>
          <p className="brand">StockControl</p>
          <h1 style={{ marginTop: 16 }}>Inventory management for your team</h1>
          <p className="page-description">
            Track products, stock levels, and inventory movements in one place.
          </p>
        </div>
        <div className="page-actions">
          <Link className="ui-button ui-button--secondary" href="/catalog">Public catalog</Link>
          <Link className="ui-button ui-button--secondary" href="/demos">Tech demos</Link>
          <Link className="ui-button ui-button--primary" href="/login">Sign in</Link>
        </div>
      </header>
      <section className="content-grid demo-grid" aria-label="Project features">
        <article className="ui-card">
          <h2>Inventory overview</h2>
          <p className="page-description">Review current stock and low-stock alerts.</p>
        </article>
        <article className="ui-card">
          <h2>Auditable movements</h2>
          <p className="page-description">Connect each stock change to a product and user.</p>
        </article>
        <article className="ui-card">
          <h2>Team-ready foundation</h2>
          <p className="page-description">Built with Next.js, TypeScript, PostgreSQL, and Prisma.</p>
        </article>
      </section>
    </main>
  );
}
