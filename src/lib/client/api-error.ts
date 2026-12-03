export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export class ApiRequestError extends Error {
  status: number;
  code: string;
  details?: ApiErrorDetail[];

  constructor(
    message: string,
    status: number,
    code = "REQUEST_FAILED",
    details?: ApiErrorDetail[]
  ) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function readApiError(
  response: Response,
  fallbackMessage: string
): Promise<ApiRequestError> {
  try {
    const payload: unknown = await response.json();
    if (
      typeof payload === "object" &&
      payload !== null &&
      "error" in payload &&
      typeof payload.error === "object" &&
      payload.error !== null
    ) {
      const errorObj = payload.error as {
        code?: unknown;
        message?: unknown;
        details?: unknown;
      };
      const code =
        typeof errorObj.code === "string" ? errorObj.code : "REQUEST_FAILED";
      const message =
        typeof errorObj.message === "string"
          ? errorObj.message
          : fallbackMessage;
      const details = Array.isArray(errorObj.details)
        ? errorObj.details.filter(
            (item): item is ApiErrorDetail =>
              typeof item === "object" &&
              item !== null &&
              "message" in item &&
              typeof item.message === "string"
          )
        : undefined;

      const detailSummary =
        details && details.length > 0
          ? ` (${details.map((d) => (d.field ? `${d.field}: ${d.message}` : d.message)).join("; ")})`
          : "";

      return new ApiRequestError(
        `${message}${detailSummary}`,
        response.status,
        code,
        details
      );
    }
  } catch {
    // Ignore non-JSON error bodies and return fallback message below.
  }

  if (response.status === 501) {
    return new ApiRequestError(
      "This REST endpoint returns 501 Not Implemented until Member 3's API branch is merged.",
      501,
      "NOT_IMPLEMENTED"
    );
  }

  return new ApiRequestError(fallbackMessage, response.status);
}
