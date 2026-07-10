import { createFileRoute } from "@tanstack/react-router";

// Proxy for Yupoo images: they require a Referer header from the yupoo domain.
export const Route = createFileRoute("/api/img")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const u = url.searchParams.get("u");
        if (!u) return new Response("missing u", { status: 400 });
        let target: URL;
        try {
          target = new URL(u);
        } catch {
          return new Response("bad url", { status: 400 });
        }
        if (!/(^|\.)yupoo\.com$/i.test(target.hostname)) {
          return new Response("forbidden host", { status: 403 });
        }
        const upstream = await fetch(target.toString(), {
          headers: {
            Referer: "https://1022669895.x.yupoo.com/",
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
          },
        });
        if (!upstream.ok || !upstream.body) {
          return new Response("upstream error", { status: 502 });
        }
        return new Response(upstream.body, {
          status: 200,
          headers: {
            "Content-Type": upstream.headers.get("content-type") ?? "image/jpeg",
            "Cache-Control": "public, max-age=86400, immutable",
          },
        });
      },
    },
  },
});
