type ApiResponse = {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
};

const CORS_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,Authorization",
};

export function success(data: unknown, statusCode = 200): ApiResponse {
  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify({ data }),
  };
}

export function error(message: string, statusCode = 500): ApiResponse {
  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify({ error: message }),
  };
}

export function parseBody<T>(event: { body?: string | null }): T {
  if (!event.body) throw new Error("Request body is empty");
  return JSON.parse(event.body) as T;
}
