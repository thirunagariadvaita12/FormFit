import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import basicSsl from "@vitejs/plugin-basic-ssl";
import type { IncomingMessage, ServerResponse } from "node:http";

// `npm run dev:phone` uses --mode phone, which turns on a self-signed HTTPS
// certificate. Phones only allow camera access over HTTPS (or localhost).
export default defineConfig(({ mode }) => {
  // Load ALL .env values (not just VITE_ ones) into process.env for the /api
  // handlers. These are server-only: nothing here is bundled into the browser code.
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));

  return {
    plugins: [react(), tailwindcss(), localApi(), ...(mode === "phone" ? [basicSsl()] : [])],
  };
});

/**
 * Lets `npm run dev` serve the files in /api the same way Vercel does
 * (/api/tts → api/tts.ts), so we don't need the Vercel CLI to test locally.
 */
function localApi(): Plugin {
  return {
    name: "formfit-local-api",
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const url = new URL(req.url ?? "/", "http://localhost");
        const match = url.pathname.match(/^\/api\/([a-z0-9-]+)$/);
        if (!match) return next();
        let mod: { default: { fetch: (r: Request) => Promise<Response> } };
        try {
          mod = await server.ssrLoadModule(`/api/${match[1]}.ts`);
        } catch {
          res.statusCode = 404;
          return res.end(JSON.stringify({ error: "Not found" }));
        }
        try {
          const chunks: Buffer[] = [];
          for await (const c of req) chunks.push(c as Buffer);
          const request = new Request(url, {
            method: req.method,
            headers: req.headers as Record<string, string>,
            body: req.method === "GET" || req.method === "HEAD" ? undefined : Buffer.concat(chunks),
          });
          const response: Response = await mod.default.fetch(request);
          res.statusCode = response.status;
          response.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (err) {
          console.error("[local api]", err);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: "Server error" }));
        }
      });
    },
  };
}
