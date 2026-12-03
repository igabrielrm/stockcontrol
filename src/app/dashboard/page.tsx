import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Toast } from "@/components/ui/toast";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD"
});

const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC"
});

interface DashboardPageProps {
  searchParams?: Promise<{ unauthorized?: string | string[] }>;
}

const movementBadgeVariant = {
  IN: "success",
  OUT: "warning",
  ADJUSTMENT: "info"
} as const;

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const resolvedSearchParams = (await searchParams) ?? {};
  const unauthorized = resolvedSearchParams.unauthorized === "1";
  const renderedAt = new Date();

  let dbError = false;
  let products: Array<{
    id: string;
    sku: string;
    name: string;
    stock: number;
    minStock: number;
    price: { toNumber: () => number };
    category: { id: string; name: string };
  }> = [];
  let recentMovements: Array<{
    id: string;
    type: "IN" | "OUT" | "ADJUSTMENT";
    quantity: number;
    reason: string;
    createdAt: Date;
    product: { name: string; sku: string };
    user: { name: string };
  }> = [];
  let categoryCount = 0;

  try {
    const [loadedProducts, loadedMovements, loadedCategoryCount] = await Promise.all([
      prisma.product.findMany({
        select: {
          id: true,
          sku: true,
          name: true,
          stock: true,
          minStock: true,
          price: true,
          category: { select: { id: true, name: true } }
        },
        orderBy: { name: "asc" }
      }),
      prisma.movement.findMany({
        take: 8,
        orderBy: { createdAt: "desc" },
        include: {
          product: { select: { name: true, sku: true } },
          user: { select: { name: true } }
        }
      }),
      prisma.category.count()
    ]);

    products = loadedProducts;
    recentMovements = loadedMovements;
    categoryCount = loadedCategoryCount;
  } catch {
    dbError = true;
  }

  const inventoryValue = products.reduce(
    (total, product) => total + product.price.toNumber() * product.stock,
    0
  );
  const totalUnits = products.reduce((total, product) => total + product.stock, 0);
  const lowStockProducts = products.filter((product) => product.stock <= product.minStock);

  const categoryTotals = Array.from(
    products.reduce((map, product) => {
      const current = map.get(product.category.id) ?? {
        name: product.category.name,
        items: 0,
        units: 0,
        value: 0,
        lowStock: 0
      };
      current.items += 1;
      current.units += product.stock;
      current.value += product.price.toNumber() * product.stock;
      if (product.stock <= product.minStock) {
        current.lowStock += 1;
      }
      map.set(product.category.id, current);
      return map;
    }, new Map<string, { name: string; items: number; units: number; value: number; lowStock: number }>())
  ).map(([, value]) => value);

  return (
    <main className="page-content">
      {unauthorized && (
        <Toast variant="error" className="dashboard-alert">
          Access denied. The user and role directory is restricted to administrators.
        </Toast>
      )}
      {dbError && (
        <Toast variant="error" className="dashboard-alert">
          Database metrics are temporarily unavailable. Verify DATABASE_URL and run Prisma migrations.
        </Toast>
      )}

      <header className="page-heading">
        <div>
          <div className="page-actions" style={{ marginBottom: 8 }}>
            <Badge variant="info">SSR · force-dynamic</Badge>
            <Badge variant="default">Rendered {dateTimeFormatter.format(renderedAt)} UTC</Badge>
          </div>
          <h1>Dashboard</h1>
          <p className="page-description">
            Server-rendered inventory indicators, low-stock alerts, and recent movement activity.
          </p>
        </div>
        <div className="page-actions">
          <Badge variant={lowStockProducts.length > 0 ? "warning" : "success"}>
            {lowStockProducts.length} low-stock alerts
          </Badge>
          <Link className="ui-button ui-button--secondary" href="/dashboard/products">
            Manage products
          </Link>
          <Link className="ui-button ui-button--primary" href="/dashboard/movements">
            Record movement
          </Link>
        </div>
      </header>

      <section className="content-grid content-grid--stats" aria-label="Inventory key performance indicators">
        <Card>
          <p className="metric-label">Total products</p>
          <p className="metric-value">{products.length}</p>
          <p className="page-description">{categoryCount} categories · {totalUnits} units</p>
        </Card>
        <Card>
          <p className="metric-label">Inventory valuation</p>
          <p className="metric-value">{currency.format(inventoryValue)}</p>
          <p className="page-description">Live PostgreSQL calculation</p>
        </Card>
        <Card>
          <p className="metric-label">Low-stock products</p>
          <p className="metric-value">{lowStockProducts.length}</p>
          <p className="page-description">At or below minimum threshold</p>
        </Card>
        <Card>
          <p className="metric-label">Recent movements</p>
          <p className="metric-value">{recentMovements.length}</p>
          <p className="page-description">Latest audited transactions</p>
        </Card>
      </section>

      <section className="content-grid">
        <Card
          title="Low-stock items"
          action={
            <Link className="ui-button ui-button--secondary" href="/dashboard/movements">
              Restock item
            </Link>
          }
        >
          {lowStockProducts.length === 0 ? (
            <p className="empty-state">No products are at or below their minimum stock.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Product</th>
                    <th>Category</th>
                    <th>On hand</th>
                    <th>Minimum</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {lowStockProducts.map((product) => (
                    <tr key={product.id}>
                      <td><code>{product.sku}</code></td>
                      <td>{product.name}</td>
                      <td>{product.category.name}</td>
                      <td>{product.stock}</td>
                      <td>{product.minStock}</td>
                      <td>
                        <Badge variant={product.stock === 0 ? "danger" : "warning"}>
                          {product.stock === 0 ? "Out of stock" : "Restock needed"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Inventory by category">
          {categoryTotals.length === 0 ? (
            <p className="empty-state">No categorized inventory items found yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Products</th>
                    <th>Total units</th>
                    <th>Valuation</th>
                    <th>Low-stock count</th>
                  </tr>
                </thead>
                <tbody>
                  {categoryTotals.map((category) => (
                    <tr key={category.name}>
                      <td>{category.name}</td>
                      <td>{category.items}</td>
                      <td>{category.units}</td>
                      <td>{currency.format(category.value)}</td>
                      <td>
                        <Badge variant={category.lowStock > 0 ? "warning" : "success"}>
                          {category.lowStock}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card
          title="Recent movements"
          action={
            <Link className="ui-button ui-button--secondary" href="/dashboard/movements">
              View history
            </Link>
          }
        >
          {recentMovements.length === 0 ? (
            <p className="empty-state">No stock movements have been recorded.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Product</th>
                    <th>Quantity</th>
                    <th>Reason</th>
                    <th>Recorded by</th>
                    <th>Date (UTC)</th>
                  </tr>
                </thead>
                <tbody>
                  {recentMovements.map((movement) => (
                    <tr key={movement.id}>
                      <td>
                        <Badge variant={movementBadgeVariant[movement.type]}>
                          {movement.type}
                        </Badge>
                      </td>
                      <td>
                        {movement.product.name}{" "}
                        <span className="page-description">({movement.product.sku})</span>
                      </td>
                      <td>
                        {movement.type === "IN"
                          ? `+${movement.quantity}`
                          : movement.type === "OUT"
                            ? `-${movement.quantity}`
                            : movement.quantity > 0
                              ? `+${movement.quantity}`
                              : movement.quantity}
                      </td>
                      <td>{movement.reason}</td>
                      <td>{movement.user.name}</td>
                      <td>{dateTimeFormatter.format(movement.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </section>
    </main>
  );
}
