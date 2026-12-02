import { NextResponse } from "next/server";

// TODO: Member 4 - Add a GraphQL products/stock query and a mutation that creates a transactional movement.
export async function POST() {
  return NextResponse.json(
    { errors: [{ message: "GraphQL is not implemented yet." }] },
    { status: 501 }
  );
}
