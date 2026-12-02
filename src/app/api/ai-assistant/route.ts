import { NextResponse } from "next/server";

// TODO: Member 3 - Implement an opt-in AI assistant for restock suggestions and product descriptions.
export async function POST() {
  return NextResponse.json(
    {
      error: {
        code: "NOT_IMPLEMENTED",
        message: "AI assistance is not configured. Do not send confidential inventory or personal data."
      },
      limitations: [
        "Suggestions are informational and must not change stock automatically.",
        "An authorized user must verify generated content before use.",
        "No third-party AI provider or credentials are configured."
      ]
    },
    { status: 501 }
  );
}
