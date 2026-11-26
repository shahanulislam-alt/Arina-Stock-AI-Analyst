export const onRequest: PagesFunction = async (context) => {
  const url = new URL(context.request.url);
  const targetUrl = `https://arina-stock-ai-analyst-1.onrender.com${url.pathname}${url.search}`;

  const forwardHeaders = new Headers();
  const allowedHeaders = ['accept', 'content-type', 'authorization', 'cache-control', 'last-event-id'];
  
  for (const key of allowedHeaders) {
    const val = context.request.headers.get(key);
    if (val) forwardHeaders.set(key, val);
  }
  if (!forwardHeaders.has('accept')) {
    forwardHeaders.set('accept', '*/*');
  }

  const response = await fetch(targetUrl, {
    method: context.request.method,
    headers: forwardHeaders,
    body: context.request.method !== 'GET' && context.request.method !== 'HEAD'
      ? context.request.body
      : undefined,
  });

  const respHeaders = new Headers(response.headers);
  respHeaders.set('Access-Control-Allow-Origin', '*');

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: respHeaders,
  });
};
