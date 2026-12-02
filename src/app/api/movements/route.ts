import { NextResponse } from "next/server";

// TODO: Member 3 - Implement movement listing with filters and pagination.
export async function GET() {
  return NextResponse.json(
    { error: { code: "NOT_IMPLEMENTED", message: "Movement listing is not implemented yet." } },
    { status: 501 }
  );
}

// TODO: Member 3 - Implement transactional stock movement creation; derive userId from the verified session.
export async function POST() {
  return NextResponse.json(
    { error: { code: "NOT_IMPLEMENTED", message: "Movement creation is not implemented yet." } },
    { status: 501 }
  );
}
