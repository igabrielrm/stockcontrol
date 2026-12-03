import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ChakraDemo } from "./_components/chakra-demo";
import { FormComparisonDemo } from "./_components/form-comparison-demo";
import { MuiDemo } from "./_components/mui-demo";

const STRATEGY_CARDS = [
  {
    badge: "SSR",
    variant: "info" as const,
    title: "Server-Side Rendering",
    href: "/dashboard",
    cta: "Open SSR Dashboard",
    summary:
      "Uses `export const dynamic = \"force-dynamic\"` to query live Prisma KPIs, low-stock counts, and recent movements on every authenticated request."
  },
  {
    badge: "ISR · 60s",
    variant: "success" as const,
    title: "Incremental Static Regeneration",
    href: "/catalog",
    cta: "Open ISR Catalog",
    summary:
      "Public catalog exports `export const revalidate = 60`, serving a fast static snapshot while regenerating in the background every 60 seconds."
  },
  {
    badge: "SSG + Jamstack",
    variant: "default" as const,
    title: "Static Site Generation",
    href: "/demos/ssg",
    cta: "Open SSG Reference",
    summary:
      "Exports `export const dynamic = \"force-static\"` for build-time HTML, paired with client-side filtering in `/catalog` without private API calls."
  },
  {
    badge: "CSR",
    variant: "warning" as const,
    title: "Client-Side Rendering",
    href: "/dashboard/products",
    cta: "Open CSR Products",
    summary:
      "Uses TanStack Query, React Hook Form, and Zod in `/dashboard/products` and `/dashboard/movements` for search, pagination, and live stock feedback."
  }
];

export default function TechnologyDemosPage() {
  return (
    <main className="page-content" style={{ padding: "36px 24px" }}>
      <header className="page-heading">
        <div>
          <div className="page-actions" style={{ marginBottom: 8 }}>
            <Badge variant="info">Member 2 · SC-5 &amp; SC-6</Badge>
            <Badge variant="default">Isolated library showcase</Badge>
          </div>
          <h1>Technology demonstrations</h1>
          <p className="page-description">
            Reproducible comparisons for rendering strategies (SSR, SSG, ISR, CSR, Jamstack),
            form libraries (Formik vs React Hook Form), and UI systems (Chakra UI vs Material UI).
          </p>
        </div>
        <div className="page-actions">
          <Link className="ui-button ui-button--secondary" href="/">
            Home
          </Link>
          <Link className="ui-button ui-button--secondary" href="/catalog">
            ISR Catalog
          </Link>
          <Link className="ui-button ui-button--primary" href="/dashboard">
            Dashboard
          </Link>
        </div>
      </header>

      <section className="content-grid" aria-label="Rendering strategies overview">
        <div className="demo-grid">
          {STRATEGY_CARDS.map((item) => (
            <Card
              key={item.title}
              title={item.title}
              action={<Badge variant={item.variant}>{item.badge}</Badge>}
            >
              <div style={{ display: "grid", gap: 14 }}>
                <p className="page-description" style={{ margin: 0 }}>
                  {item.summary}
                </p>
                <div>
                  <Link className="ui-button ui-button--secondary ui-button--sm" href={item.href}>
                    {item.cta}
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <FormComparisonDemo />

      <section className="content-grid" aria-label="UI component library showcases">
        <div className="demo-grid">
          <ChakraDemo />
          <MuiDemo />
        </div>
      </section>
    </main>
  );
}
