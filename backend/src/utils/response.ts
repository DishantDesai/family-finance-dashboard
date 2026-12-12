type ApiResponse = {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
};

const JSON_HEADERS = {
  "Content-Type": "application/json",
};

export function success(data: unknown, statusCode = 200): ApiResponse {
  return {
    statusCode,
    headers: JSON_HEADERS,
    body: JSON.stringify({ data }),
  };
}

export function error(message: string, statusCode = 500): ApiResponse {
  return {
    statusCode,
    headers: JSON_HEADERS,
    body: JSON.stringify({ error: message }),
  };
}

export function parseBody<T>(event: { body?: string | null }): T {
  if (!event.body) throw new Error("Request body is empty");
  return JSON.parse(event.body) as T;
}
