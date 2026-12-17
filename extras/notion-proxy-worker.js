// 단독 Cloudflare Worker용 (Workers & Pages → Create → Worker → 이 코드를 붙여넣고 Deploy)
// 배포 후 나온 주소(https://xxx.workers.dev)를 위젯 설정의 '프록시 주소'에 입력하세요.
const OK = /^(pages|databases|search|users|blocks)(\/|$)/;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type,x-notion-token' };
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', ...CORS } });

async function proxy(request) {
  const u = new URL(request.url);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const path = u.pathname.replace(/^\/(api\/notion\/)?/, '');
  if (path === 'ping' || path === '') return J({ ok: true });
  if (!OK.test(path)) return J({ message: '허용되지 않은 경로입니다' }, 403);
  const token = request.headers.get('x-notion-token');
  if (!token) return J({ message: 'Notion 토큰이 없습니다' }, 401);
  const init = { method: request.method, headers: { Authorization: 'Bearer ' + token, 'Notion-Version': '2022-06-28', 'Content-Type': 'application/json' } };
  if (!['GET', 'HEAD'].includes(request.method)) init.body = await request.text();
  try {
    const r = await fetch('https://api.notion.com/v1/' + path + u.search, init);
    return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json', 'Retry-After': r.headers.get('Retry-After') || '', ...CORS } });
  } catch (e) {
    return J({ message: 'Notion 서버에 연결하지 못했습니다' }, 502);
  }
}


export default { fetch: (request) => proxy(request) };
