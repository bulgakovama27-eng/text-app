import { jsonError, jsonOk } from "@/lib/api-response";
import { currentUser } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const user = await currentUser();
  if (!user) {
    return jsonError("unauthorized", "Вы не вошли в аккаунт.", 401);
  }
  return jsonOk({ user: { id: user.id, name: user.name } });
}
