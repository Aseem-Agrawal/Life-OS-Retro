import { handleApiRequest } from '../../server/apiHandler.js';
import { createBlobsStore } from '../../server/blobsStore.js';

const store = createBlobsStore();

export default async (req) => {
  const url = new URL(req.url);
  const pathname = url.pathname.replace(/^\/\.netlify\/functions\/api/, '/api') || '/api';
  const proto = req.headers.get('x-forwarded-proto') || url.protocol.replace(':', '');

  const readBody = async () => {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return {};
    try {
      const text = await req.text();
      return text ? JSON.parse(text) : {};
    } catch {
      return {};
    }
  };

  const result = await handleApiRequest(
    {
      method: req.method,
      pathname,
      searchParams: url.searchParams,
      cookieHeader: req.headers.get('cookie') || '',
      isHttps: proto === 'https',
      body: readBody,
    },
    store
  );

  if (!result) {
    return new Response(JSON.stringify({ error: 'Not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  return new Response(result.status === 204 ? null : result.body, {
    status: result.status,
    headers: result.headers,
  });
};
