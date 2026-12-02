import { PrismaClient, UserRole, MovementType } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const operatorPassword = process.env.SEED_OPERATOR_PASSWORD;

  if (!adminPassword || !operatorPassword) {
    throw new Error("SEED_ADMIN_PASSWORD and SEED_OPERATOR_PASSWORD must be set before seeding.");
  }
  if (
    adminPassword.length < 12 ||
    operatorPassword.length < 12 ||
    new TextEncoder().encode(adminPassword).length > 72 ||
    new TextEncoder().encode(operatorPassword).length > 72
  ) {
    throw new Error("Seed passwords must contain 12 to 72 UTF-8 bytes.");
  }

  const [adminHash, operatorHash] = await Promise.all([
    hash(adminPassword, 12),
    hash(operatorPassword, 12)
  ]);

  const admin = await prisma.user.upsert({
    where: { email: "admin@uce.edu.ec" },
    update: { name: "StockControl Administrator", passwordHash: adminHash, role: UserRole.ADMIN },
    create: {
      name: "StockControl Administrator",
      email: "admin@uce.edu.ec",
      passwordHash: adminHash,
      role: UserRole.ADMIN
    }
  });
  const operator = await prisma.user.upsert({
    where: { email: "operator@uce.edu.ec" },
    update: {
      name: "StockControl Operator",
      passwordHash: operatorHash,
      role: UserRole.OPERATOR
    },
    create: {
      name: "StockControl Operator",
      email: "operator@uce.edu.ec",
      passwordHash: operatorHash,
      role: UserRole.OPERATOR
    }
  });

  const categoryRows = [
    { name: "Electronics", description: "Computers and electronic accessories." },
    { name: "Office Supplies", description: "Equipment and supplies for office work." },
    { name: "Furniture", description: "Furniture and workplace fixtures." }
  ];
  const categories = await Promise.all(
    categoryRows.map(({ name, description }) =>
      prisma.category.upsert({ where: { name }, update: { description }, create: { name, description } })
    )
  );
  const [electronics, office, furniture] = categories;

  const productRows = [
    { sku: "ELEC-001", name: "Laptop", description: "Development laptop.", price: "899.00", stock: 8, minStock: 4, categoryId: electronics.id },
    { sku: "ELEC-002", name: "Keyboard", description: "USB keyboard.", price: "29.50", stock: 4, minStock: 5, categoryId: electronics.id },
    { sku: "ELEC-003", name: "Monitor", description: "24-inch monitor.", price: "179.00", stock: 12, minStock: 5, categoryId: electronics.id },
    { sku: "OFF-001", name: "Printer", description: "Office laser printer.", price: "225.00", stock: 2, minStock: 3, categoryId: office.id },
    { sku: "FUR-001", name: "Office Chair", description: "Adjustable office chair.", price: "145.00", stock: 0, minStock: 2, categoryId: furniture.id },
    { sku: "ELEC-004", name: "Wireless Mouse", description: "Wireless optical mouse.", price: "18.75", stock: 0, minStock: 6, categoryId: electronics.id }
  ];
  const products = await Promise.all(
    productRows.map((product) =>
      prisma.product.upsert({
        where: { sku: product.sku },
        update: product,
        create: product
      })
    )
  );

  const initialMovements = [
    { key: "seed-laptop-receipt", type: MovementType.IN, quantity: 8, reason: "Initial demo stock: laptop.", product: products[0], user: admin },
    { key: "seed-keyboard-receipt", type: MovementType.IN, quantity: 4, reason: "Initial demo stock: keyboard.", product: products[1], user: admin },
    { key: "seed-monitor-receipt", type: MovementType.IN, quantity: 12, reason: "Initial demo stock: monitor.", product: products[2], user: operator },
    { key: "seed-printer-receipt", type: MovementType.IN, quantity: 2, reason: "Initial demo stock: printer.", product: products[3], user: operator }
  ];

  for (const movement of initialMovements) {
    const existing = await prisma.movement.findFirst({ where: { reason: movement.key } });
    if (!existing) {
      await prisma.movement.create({
        data: {
          type: movement.type,
          quantity: movement.quantity,
          reason: movement.key,
          productId: movement.product.id,
          userId: movement.user.id
        }
      });
    }
  }

  console.log("Seed completed: 2 users, 3 categories, 6 products, and 4 initial movements.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => prisma.$disconnect());
