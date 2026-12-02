import { compare } from "bcryptjs";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  createSessionToken,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS
} from "@/lib/auth/session";
import { hasTrustedOrigin } from "@/lib/auth/origin";

const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z
    .string()
    .min(12)
    .max(72)
    .refine((value) => new TextEncoder().encode(value).length <= 72)
});

export async function POST(request: NextRequest) {
  if (!hasTrustedOrigin(request)) {
    return NextResponse.json(
      { error: { code: "ORIGIN_NOT_ALLOWED", message: "Request origin is not allowed." } },
      { status: 403 }
    );
  }

  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32 || secret.includes("replace-with")) {
    return NextResponse.json(
      { error: { code: "AUTH_NOT_CONFIGURED", message: "Authentication is not configured." } },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Request body must be valid JSON." } },
      { status: 400 }
    );
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Email or password format is invalid." } },
      { status: 400 }
    );
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
      select: { id: true, name: true, email: true, role: true, passwordHash: true }
    });
    if (!user || !(await compare(parsed.data.password, user.passwordHash))) {
      return NextResponse.json(
        { error: { code: "INVALID_CREDENTIALS", message: "Email or password is incorrect." } },
        { status: 401 }
      );
    }

    const token = await createSessionToken(
      { sub: user.id, role: user.role },
      secret
    );
    const response = NextResponse.json({
      data: { id: user.id, name: user.name, email: user.email, role: user.role }
    });
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_TTL_SECONDS
    });
    return response;
  } catch (error) {
    console.error("Login operation failed.", {
      code:
        typeof error === "object" && error !== null && "code" in error
          ? String(error.code)
          : "UNKNOWN"
    });
    return NextResponse.json(
      { error: { code: "AUTH_SERVICE_UNAVAILABLE", message: "Sign-in is temporarily unavailable." } },
      { status: 503 }
    );
  }
}
