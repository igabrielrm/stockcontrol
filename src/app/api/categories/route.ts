import { NextResponse } from "next/server";
import { getRequestSession } from "@/lib/auth/request-session";

async function denyNonAdmin() {
  const session = await getRequestSession();
  if (!session) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication is required." } },
      { status: 401 }
    );
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json(
      {
        error: {
          code: "FORBIDDEN",
          message: "Category changes require the ADMIN role."
        }
      },
      { status: 403 }
    );
  }
  return null;
}

// TODO: Member 3 - Implement the authenticated categories REST API with server-side Zod validation and pagination.
export async function GET() {
  return NextResponse.json(
    { error: { code: "NOT_IMPLEMENTED", message: "Category listing is not implemented yet." } },
    { status: 501 }
  );
}

// TODO: Member 3 - Implement category creation with server-side validation and role checks.
export async function POST() {
  const denied = await denyNonAdmin();
  if (denied) return denied;

  return NextResponse.json(
    { error: { code: "NOT_IMPLEMENTED", message: "Category creation is not implemented yet." } },
    { status: 501 }
  );
}

export async function PUT() {
  const denied = await denyNonAdmin();
  if (denied) return denied;

  return NextResponse.json(
    { error: { code: "NOT_IMPLEMENTED", message: "Category updates are not implemented yet." } },
    { status: 501 }
  );
}

export async function PATCH() {
  const denied = await denyNonAdmin();
  if (denied) return denied;

  return NextResponse.json(
    { error: { code: "NOT_IMPLEMENTED", message: "Category updates are not implemented yet." } },
    { status: 501 }
  );
}

export async function DELETE() {
  const denied = await denyNonAdmin();
  if (denied) return denied;

  return NextResponse.json(
    { error: { code: "NOT_IMPLEMENTED", message: "Category deletion is not implemented yet." } },
    { status: 501 }
  );
}
