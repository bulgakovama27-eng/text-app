import { cookies } from "next/headers";
import { z } from "zod";
import { errorFromException, jsonError, jsonOk } from "@/lib/api-response";
import { cleanupSessions, createSession, registerUser } from "@/lib/auth";
import { requestIp } from "@/lib/logger";
import { hitLimit } from "@/lib/rate-limit";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().min(1).max(200),
  phone: z.string().min(1).max(40),
  password: z.string().min(1).max(200),
});

export async function POST(request: Request): Promise<Response> {
  const limit = hitLimit(`register:${requestIp(request.headers)}`);
  if (!limit.allowed) {
    return jsonError(
      "rate_limited",
      `Слишком много попыток. Попробуйте через ${limit.retryAfterSec} секунд.`,
      429,
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("bad_json", "Не получилось прочитать запрос.", 400);
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return jsonError("bad_request", "Заполните имя, телефон и пароль.", 400);
  }

  try {
    const user = await registerUser(parsed.data);
    cleanupSessions();

    const token = createSession(user.id);
    (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions());

    return jsonOk({ user: { id: user.id, name: user.name } });
  } catch (error) {
    return errorFromException(error);
  }
}
