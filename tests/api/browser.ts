import { errorBodySchema } from "@/shared/schemas/error";

export const SITE = "http://localhost:3000";

export type Endpoint = (
  request: Request,
  context: { params: Promise<Record<string, string>> },
) => Promise<Response>;

/** A browser that keeps its cookies. */
export class Browser {
  private readonly cookies = new Map<string, string>();

  async call(
    endpoint: Endpoint,
    method: "GET" | "POST" | "PATCH" | "DELETE",
    body?: unknown,
    params: Record<string, string> = {},
    /** The address, for endpoints that read the query. */
    path = "/api/test",
  ): Promise<{ status: number; body: unknown; response: Response }> {
    const cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; ");
    const request = new Request(`${SITE}${path}`, {
      method,
      headers: { cookie, origin: SITE, "content-type": "application/json" },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    const response = await endpoint(request, { params: Promise.resolve(params) });
    for (const line of response.headers.getSetCookie()) {
      const [, name, value] = /^([^=]+)=([^;]*)/.exec(line)!;
      if (value === "") {
        this.cookies.delete(name!);
      } else {
        this.cookies.set(name!, value!);
      }
    }
    const text = await response.text();
    return { status: response.status, body: text === "" ? null : JSON.parse(text), response };
  }

  setCookie(name: string, value: string): void {
    this.cookies.set(name, value);
  }

  get cookieNames(): string[] {
    return [...this.cookies.keys()];
  }
}

export const codeOf = (body: unknown) => errorBodySchema.parse(body).error.code;
