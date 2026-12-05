import { cookies } from "next/headers";
import { jsonOk } from "@/lib/api-response";
import { deleteSession } from "@/lib/auth";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(): Promise<Response> {
  const store = await cookies();
  deleteSession(store.get(SESSION_COOKIE)?.value);
  store.set(SESSION_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 });

  return jsonOk({});
}
