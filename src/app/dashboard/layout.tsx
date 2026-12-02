import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard-shell";
import { getRequestSession } from "@/lib/auth/request-session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  const session = await getRequestSession();
  if (!session) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    select: { id: true, name: true, email: true, role: true }
  });

  if (!user) {
    redirect("/login");
  }

  return <DashboardShell initialUser={user}>{children}</DashboardShell>;
}
