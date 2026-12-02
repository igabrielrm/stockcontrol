import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Toast } from "@/components/ui/toast";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD"
});

interface DashboardPageProps {
  searchParams?: Promise<{ unauthorized?: string | string[] }>;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const resolvedSearchParams = (await searchParams) ?? {};
  const unauthorized = resolvedSearchParams.unauthorized === "1";
  const [products, recentMovements] = await Promise.all([
    prisma.product.findMany({
      select: { id: true, name: true, stock: true, minStock: true, price: true }
    }),
    prisma.movement.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      include: {
        product: { select: { name: true, sku: true } },
        user: { select: { name: true } }
      }
    })
  ]);
  const inventoryValue = products.reduce(
    (total, product) => total + product.price.toNumber() * product.stock,
    0
  );
  const lowStockProducts = products.filter((product) => product.stock <= product.minStock);

  return (
    <main className="page-content">
      {unauthorized && (
        <Toast variant="error" className="dashboard-alert">
          Access denied. The user and role directory is restricted to administrators.
        </Toast>
      )}
      <header className="page-heading">
        <div>
          <h1>Dashboard</h1>
          <p className="page-description">Live inventory indicators and recent activity.</p>
        </div>
        <Badge variant={lowStockProducts.length > 0 ? "warning" : "success"}>
          {lowStockProducts.length} low-stock alerts
        </Badge>
      </header>

      <section className="content-grid content-grid--stats" aria-label="Inventory key performance indicators">
        <Card>
          <p className="metric-label">Total products</p>
          <p className="metric-value">{products.length}</p>
        </Card>
        <Card>
          <p className="metric-label">Inventory valuation</p>
          <p className="metric-value">{currency.format(inventoryValue)}</p>
        </Card>
        <Card>
          <p className="metric-label">Low-stock products</p>
          <p className="metric-value">{lowStockProducts.length}</p>
        </Card>
        <Card>
          <p className="metric-label">Recent movements</p>
          <p className="metric-value">{recentMovements.length}</p>
        </Card>
      </section>

      <section className="content-grid">
        <Card title="Low-stock items">
          {lowStockProducts.length === 0 ? (
            <p className="empty-state">No products are at or below their minimum stock.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Product</th><th>On hand</th><th>Minimum</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {lowStockProducts.map((product) => (
                    <tr key={product.id}>
                      <td>{product.name}</td>
                      <td>{product.stock}</td>
                      <td>{product.minStock}</td>
                      <td><Badge variant="warning">Restock needed</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Recent movements">
          {recentMovements.length === 0 ? (
            <p className="empty-state">No stock movements have been recorded.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Type</th><th>Product</th><th>Quantity</th><th>Recorded by</th></tr>
                </thead>
                <tbody>
                  {recentMovements.map((movement) => (
                    <tr key={movement.id}>
                      <td>{movement.type}</td>
                      <td>{movement.product.name} <span className="page-description">({movement.product.sku})</span></td>
                      <td>{movement.quantity}</td>
                      <td>{movement.user.name}</td>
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
