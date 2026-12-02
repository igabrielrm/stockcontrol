import { NextResponse } from "next/server";

// TODO: Member 3 - Implement the authenticated categories REST API with server-side Zod validation and pagination.
export async function GET() {
  return NextResponse.json(
    { error: { code: "NOT_IMPLEMENTED", message: "Category listing is not implemented yet." } },
    { status: 501 }
  );
}

// TODO: Member 3 - Implement category creation with server-side validation and role checks.
export async function POST() {
  return NextResponse.json(
    { error: { code: "NOT_IMPLEMENTED", message: "Category creation is not implemented yet." } },
    { status: 501 }
  );
}
