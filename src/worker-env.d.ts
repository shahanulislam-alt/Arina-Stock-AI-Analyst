/**
 * Minimal type shims for the Cloudflare Worker entry (src/worker.ts), so `npm run lint` works
 * without generating Cloudflare types. Only what the entry uses is declared.
 */
interface KvLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

interface WorkerEnv {
  /** KV namespace binding (see wrangler.jsonc). */
  STATE: KvLike;
  [key: string]: unknown;
}

declare module 'cloudflare:workers' {
  export const env: WorkerEnv;
}

declare module 'cloudflare:node' {
  export function httpServerHandler(options: { port: number }): {
    fetch(request: Request, env?: unknown, ctx?: unknown): Promise<Response>;
  };
}

declare module '*.csv' {
  const content: string;
  export default content;
}
