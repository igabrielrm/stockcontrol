import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hasTrustedOrigin } from "@/lib/auth/origin";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";
import { executeInventoryGraphql } from "@/lib/graphql/inventory";

const graphqlRequestSchema = z.object({
  query: z.string().min(1).max(16_384),
  variables: z.record(z.unknown()).optional(),
  operationName: z.string().min(1).max(128).optional()
});

export async function POST(request: NextRequest) {
  if (!hasTrustedOrigin(request)) {
    return NextResponse.json(
      { errors: [{ message: "Untrusted request origin." }] },
      { status: 403 }
    );
  }

  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32 || secret.includes("replace-with")) {
    return NextResponse.json(
      { errors: [{ message: "Authentication is not configured on the server." }] },
      { status: 503 }
    );
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySessionToken(token, secret) : null;

  if (!session) {
    return NextResponse.json(
      { errors: [{ message: "Authentication required." }] },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { errors: [{ message: "Request body must be valid JSON." }] },
      { status: 400 }
    );
  }

  const parsed = graphqlRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { errors: [{ message: "Invalid GraphQL request payload." }] },
      { status: 400 }
    );
  }

  const result = await executeInventoryGraphql({
    query: parsed.data.query,
    variables: parsed.data.variables,
    operationName: parsed.data.operationName,
    session
  });

  const hasForbidden = result.errors?.some((err) => err.message.startsWith("FORBIDDEN_ROLE:"));
  return NextResponse.json(result, { status: hasForbidden ? 403 : 200 });
}
