/**
 * Minimal Cloudflare Pages type shims needed to type-check Pages Functions.
 */
interface PagesRequestContext {
  request: Request;
  env: unknown;
  params: Record<string, string>;
  waitUntil(promise: Promise<unknown>): void;
  next(): Promise<Response>;
}

type PagesFunction = (context: PagesRequestContext) => Response | Promise<Response>;
