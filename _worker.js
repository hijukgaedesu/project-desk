// Cloudflare Pages "advanced mode" worker.
// 브라우저에서 Notion API를 직접 부르면 CORS로 막히므로, 같은 도메인의 /api/notion/* 로 받아서 대신 전달합니다.
// 토큰은 저장하지 않고 요청 헤더(x-notion-token)로만 통과시킵니다.
const OK = /^(pages|databases|search|users)(\/|$)/;
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json' } });

export default {
  async fetch(request, env) {
    const u = new URL(request.url);
    if (!u.pathname.startsWith('/api/notion/')) return env.ASSETS.fetch(request);
    const path = u.pathname.slice('/api/notion/'.length);
    if (!OK.test(path)) return J({ message: '허용되지 않은 경로입니다' }, 403);
    const token = request.headers.get('x-notion-token');
    if (!token) return J({ message: 'Notion 토큰이 없습니다' }, 401);
    const init = {
      method: request.method,
      headers: { Authorization: 'Bearer ' + token, 'Notion-Version': '2022-06-28', 'Content-Type': 'application/json' },
    };
    if (!['GET', 'HEAD'].includes(request.method)) init.body = await request.text();
    try {
      const r = await fetch('https://api.notion.com/v1/' + path + u.search, init);
      return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json', 'Retry-After': r.headers.get('Retry-After') || '' } });
    } catch (e) {
      return J({ message: 'Notion 서버에 연결하지 못했습니다' }, 502);
    }
  },
};
