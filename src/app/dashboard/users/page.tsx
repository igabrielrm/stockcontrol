import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getRequestSession } from "@/lib/auth/request-session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// TODO: Member 2/3 - Extend user management with invitations, role changes, and deactivation.

export default async function UsersPage() {
  const session = await getRequestSession();
  if (session?.role !== "ADMIN") {
    redirect("/dashboard?unauthorized=1");
  }

  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true
    },
    orderBy: { name: "asc" }
  });

  return (
    <main className="module-page">
      <header className="page-heading">
        <div>
          <h1>User &amp; role directory</h1>
          <p className="page-description">
            Administrator-only view of the seeded accounts and their assigned roles.
          </p>
        </div>
        <Badge variant="info">ADMIN only</Badge>
      </header>

      <Card title="Registered users">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>{user.name}</td>
                  <td>{user.email}</td>
                  <td>
                    <Badge variant={user.role === "ADMIN" ? "info" : "default"}>
                      {user.role}
                    </Badge>
                  </td>
                  <td>{user.createdAt.toLocaleDateString("en-US")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <p className="page-description">
        Role changes are outside the current base architecture scope.
      </p>
    </main>
  );
}
