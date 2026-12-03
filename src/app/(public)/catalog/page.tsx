import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import {
  CatalogExplorer,
  type PublicCatalogCategory,
  type PublicCatalogProduct
} from "./catalog-explorer";

export const revalidate = 60;

export default async function PublicCatalogPage() {
  const generatedAt = new Date().toISOString();
  let catalogUnavailable = false;
  let categories: PublicCatalogCategory[] = [];
  let products: PublicCatalogProduct[] = [];

  if (!process.env.DATABASE_URL) {
    catalogUnavailable = true;
  } else {
    try {
      const [loadedCategories, loadedProducts] = await Promise.all([
        prisma.category.findMany({
          select: { id: true, name: true, description: true },
          orderBy: { name: "asc" }
        }),
        prisma.product.findMany({
          select: {
            id: true,
            sku: true,
            name: true,
            description: true,
            price: true,
            stock: true,
            minStock: true,
            categoryId: true,
            updatedAt: true,
            category: { select: { name: true } }
          },
          orderBy: [{ category: { name: "asc" } }, { name: "asc" }]
        })
      ]);

      categories = loadedCategories;
      products = loadedProducts.map((product) => ({
        id: product.id,
        sku: product.sku,
        name: product.name,
        description: product.description,
        price: product.price.toNumber(),
        stock: product.stock,
        minStock: product.minStock,
        categoryId: product.categoryId,
        categoryName: product.category.name,
        updatedAt: product.updatedAt.toISOString()
      }));
    } catch {
      catalogUnavailable = true;
    }
  }

  return (
    <main className="page-content" style={{ padding: "48px 24px" }}>
      <header className="page-heading">
        <div>
          <div className="page-actions" style={{ marginBottom: 8 }}>
            <Badge variant="info">ISR · revalidate = 60s</Badge>
            <Badge variant="success">Jamstack · Static-first</Badge>
          </div>
          <h1>Public product catalog</h1>
          <p className="page-description">
            Static-first public catalog regenerated with Incremental Static Regeneration every 60
            seconds. Only public product metadata is exposed; authenticated movements and user
            accounts remain isolated behind session cookies.
          </p>
        </div>
        <div className="page-actions">
          <Link className="ui-button ui-button--secondary" href="/">
            Home
          </Link>
          <Link className="ui-button ui-button--secondary" href="/demos/ssg">
            SSG reference
          </Link>
          <Link className="ui-button ui-button--primary" href="/login">
            Team sign in
          </Link>
        </div>
      </header>

      <section className="content-grid" style={{ marginTop: 20 }}>
        <Card title="Rendering architecture boundary">
          <p className="page-description" style={{ margin: 0 }}>
            <strong>ISR (`export const revalidate = 60`):</strong> Next.js serves the pre-rendered
            catalog snapshot immediately and revalidates in the background at most once per 60
            seconds. Client-side search and category filters hydrate cleanly in the browser without
            requiring an authenticated REST call.
          </p>
        </Card>
      </section>

      <CatalogExplorer
        products={products}
        categories={categories}
        generatedAt={generatedAt}
        catalogUnavailable={catalogUnavailable}
      />
    </main>
  );
}
