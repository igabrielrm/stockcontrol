import type { NextRequest, NextResponse } from "next/server";
import { hasTrustedOrigin } from "@/lib/auth/origin";
import { getRequestSession } from "@/lib/auth/request-session";
import type { SessionPayload, SessionRole } from "@/lib/auth/session";
import { apiError } from "@/lib/api/http";

export interface RequireApiSessionOptions {
  roles?: SessionRole[];
  checkOrigin?: boolean;
}

export type RequireApiSessionResult =
  | { ok: true; session: SessionPayload }
  | { ok: false; response: NextResponse };

export async function requireApiSession(
  request: NextRequest,
  options?: RequireApiSessionOptions
): Promise<RequireApiSessionResult> {
  if (options?.checkOrigin && !hasTrustedOrigin(request)) {
    return {
      ok: false,
      response: apiError(
        403,
        "ORIGIN_NOT_ALLOWED",
        "Request origin is not allowed."
      )
    };
  }

  let session: SessionPayload | null;
  try {
    session = await getRequestSession();
  } catch {
    return {
      ok: false,
      response: apiError(
        503,
        "AUTH_NOT_CONFIGURED",
        "Authentication is not configured."
      )
    };
  }

  if (!session) {
    return {
      ok: false,
      response: apiError(401, "UNAUTHORIZED", "Authentication is required.")
    };
  }

  if (options?.roles && !options.roles.includes(session.role)) {
    return {
      ok: false,
      response: apiError(
        403,
        "FORBIDDEN",
        "You do not have permission to perform this action."
      )
    };
  }

  return { ok: true, session };
}
