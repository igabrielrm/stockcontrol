import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getRequestSession } from "@/lib/auth/request-session";

export async function GET() {
  try {
    const session = await getRequestSession();
    if (!session) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication is required." } },
        { status: 401 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.sub },
      select: { id: true, name: true, email: true, role: true }
    });

    if (!user) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authenticated user was not found." } },
        { status: 401 }
      );
    }

    return NextResponse.json({ data: user });
  } catch (error) {
    console.error("Current session lookup failed.", {
      code:
        typeof error === "object" && error !== null && "code" in error
          ? String(error.code)
          : "UNKNOWN"
    });
    return NextResponse.json(
      {
        error: {
          code: "AUTH_SERVICE_UNAVAILABLE",
          message: "Unable to read the current session."
        }
      },
      { status: 503 }
    );
  }
}
