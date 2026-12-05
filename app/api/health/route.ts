import { isProviderConfigured, providerModel, resolveProvider } from "@/lib/rewrite/provider";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(): Response {
  return new Response(
    JSON.stringify({
      ok: true,
      service: "text-po-chelovecheski",
      version: "1.1.0",
      provider: resolveProvider(),
      model: providerModel(),
      configured: isProviderConfigured(),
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
