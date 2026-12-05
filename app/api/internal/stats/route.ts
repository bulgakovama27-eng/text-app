import { recentMetrics, summaryFor } from "@/lib/metrics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Служебная статистика для бота сообщества.
 * Доступна только с внутренним токеном: без него эндпоинт отвечает 404,
 * чтобы не светить данные наружу.
 */
export function GET(request: Request): Response {
  const expected = process.env.INTERNAL_STATS_TOKEN?.trim();

  if (!expected) {
    return new Response("Not found", { status: 404 });
  }

  const provided = request.headers.get("x-internal-token")?.trim() ?? "";
  if (provided !== expected) {
    return new Response("Forbidden", { status: 403 });
  }

  const url = new URL(request.url);
  const limit = Number(url.searchParams.get("limit") ?? 5);

  return new Response(
    JSON.stringify({
      ok: true,
      summary: summaryFor(),
      recent: recentMetrics(Number.isFinite(limit) ? limit : 5),
    }),
    {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
      },
    },
  );
}
