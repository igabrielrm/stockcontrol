import { NextResponse } from "next/server";

// TODO: Member 3 - Implement product listing with server-side Zod validation, search, filters, and pagination.
export async function GET() {
  return NextResponse.json(
    { error: { code: "NOT_IMPLEMENTED", message: "Product listing is not implemented yet." } },
    { status: 501 }
  );
}

// TODO: Member 3 - Implement authenticated product creation with server-side validation.
export async function POST() {
  return NextResponse.json(
    { error: { code: "NOT_IMPLEMENTED", message: "Product creation is not implemented yet." } },
    { status: 501 }
  );
}
