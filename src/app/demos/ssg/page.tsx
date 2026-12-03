import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export const dynamic = "force-static";

const BUILD_RENDERED_AT = new Date().toISOString();

const RENDERING_STRATEGIES = [
  {
    strategy: "SSG (Static Site Generation)",
    route: "/demos/ssg",
    config: 'export const dynamic = "force-static"',
    timing: "Build time only",
    useCase: "Architecture documentation, reference matrices, and immutable public landing views."
  },
  {
    strategy: "ISR (Incremental Static Regeneration)",
    route: "/catalog",
    config: "export const revalidate = 60",
    timing: "Build time + background refresh every 60s",
    useCase: "Read-only public product catalog decoupled from private dashboard sessions."
  },
  {
    strategy: "SSR (Server-Side Rendering)",
    route: "/dashboard",
    config: 'export const dynamic = "force-dynamic"',
    timing: "Every authenticated HTTP request",
    useCase: "Live inventory KPIs, low-stock alerts, and recent movement audit tables."
  },
  {
    strategy: "CSR (Client-Side Rendering)",
    route: "/dashboard/products",
    config: '"use client" + TanStack Query + RHF',
    timing: "Browser runtime via authenticated REST",
    useCase: "Interactive search, category filters, pagination, and CRUD forms."
  },
  {
    strategy: "Jamstack Pattern",
    route: "/catalog",
    config: "Pre-rendered HTML + browser filtering",
    timing: "Static HTML delivery + instant client UI",
    useCase: "Fast public catalog browsing with zero server roundtrips for filtering."
  }
];

export default function SsgReferencePage() {
  return (
    <main className="page-content" style={{ padding: "48px 24px" }}>
      <header className="page-heading">
        <div>
          <div className="page-actions" style={{ marginBottom: 8 }}>
            <Badge variant="info">SSG · force-static</Badge>
            <Badge variant="default">Built {BUILD_RENDERED_AT}</Badge>
          </div>
          <h1>Static Site Generation &amp; Jamstack Reference</h1>
          <p className="page-description">
            This page is statically generated at build time using{" "}
            <code>export const dynamic = &quot;force-static&quot;</code>. Its timestamp stays fixed
            across browser reloads until a new build runs.
          </p>
        </div>
        <div className="page-actions">
          <Link className="ui-button ui-button--secondary" href="/catalog">
            ISR Catalog (60s)
          </Link>
          <Link className="ui-button ui-button--secondary" href="/demos">
            Technology demos
          </Link>
          <Link className="ui-button ui-button--primary" href="/dashboard">
            SSR Dashboard
          </Link>
        </div>
      </header>

      <section className="content-grid">
        <Card title="StockControl rendering strategy map">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Strategy</th>
                  <th>Reproducible route</th>
                  <th>Next.js directive</th>
                  <th>When HTML renders</th>
                  <th>StockControl use case</th>
                </tr>
              </thead>
              <tbody>
                {RENDERING_STRATEGIES.map((row) => (
                  <tr key={row.strategy}>
                    <td><strong>{row.strategy}</strong></td>
                    <td>
                      <Link href={row.route} style={{ color: "var(--primary)", fontWeight: 600 }}>
                        <code>{row.route}</code>
                      </Link>
                    </td>
                    <td><code>{row.config}</code></td>
                    <td>{row.timing}</td>
                    <td>{row.useCase}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>
    </main>
  );
}
