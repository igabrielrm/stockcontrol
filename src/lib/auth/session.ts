export const SESSION_COOKIE = "stockcontrol_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 8;

export type SessionRole = "ADMIN" | "OPERATOR";

export interface SessionPayload {
  sub: string;
  role: SessionRole;
  exp: number;
}

function isSessionPayload(value: unknown): value is SessionPayload {
  if (typeof value !== "object" || value === null) return false;
  const payload = value as Record<string, unknown>;
  return (
    typeof payload.sub === "string" &&
    (payload.role === "ADMIN" || payload.role === "OPERATOR") &&
    Number.isInteger(payload.exp)
  );
}

function encodeBase64Url(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function decodeBase64Url(value: string): string {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

async function importSigningKey(secret: string): Promise<CryptoKey> {
  if (secret.length < 32 || secret.includes("replace-with")) {
    throw new Error("AUTH_SECRET must be a unique value with at least 32 characters.");
  }

  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function createSessionToken(
  user: Pick<SessionPayload, "sub" | "role">,
  secret: string,
  now = Date.now()
): Promise<string> {
  const payload: SessionPayload = {
    ...user,
    exp: Math.floor(now / 1000) + SESSION_TTL_SECONDS
  };
  const encodedPayload = encodeBase64Url(JSON.stringify(payload));
  const key = await importSigningKey(secret);
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(encodedPayload)
  );
  const signatureBytes = new Uint8Array(signature);
  let binary = "";
  signatureBytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  const encodedSignature = btoa(binary)
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");

  return `${encodedPayload}.${encodedSignature}`;
}

export async function verifySessionToken(
  token: string,
  secret: string,
  now = Date.now()
): Promise<SessionPayload | null> {
  const [encodedPayload, encodedSignature, extra] = token.split(".");
  if (!encodedPayload || !encodedSignature || extra) {
    return null;
  }

  try {
    const key = await importSigningKey(secret);
    const signatureBase64 = encodedSignature.replace(/-/g, "+").replace(/_/g, "/");
    const paddedSignature = signatureBase64.padEnd(
      Math.ceil(signatureBase64.length / 4) * 4,
      "="
    );
    const signatureBinary = atob(paddedSignature);
    const signature = Uint8Array.from(signatureBinary, (character) =>
      character.charCodeAt(0)
    );
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      signature,
      new TextEncoder().encode(encodedPayload)
    );
    if (!valid) {
      return null;
    }

    const payload: unknown = JSON.parse(decodeBase64Url(encodedPayload));
    if (!isSessionPayload(payload) || payload.exp <= Math.floor(now / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}
