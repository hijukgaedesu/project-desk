// Cloudflare Pages "advanced mode" worker (프로젝트 루트의 _worker.js)
// /api/notion/* 요청을 Notion API로 대신 전달합니다 (브라우저 CORS 회피).
// 확인: https://내도메인/api/notion/ping  →  {"ok":true}
const OK = /^(pages|databases|search|users|blocks|file_uploads)(\/|$)/;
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
  const isSend = /^file_uploads\/[^/]+\/send$/.test(path);
  const init = { method: request.method, headers: { Authorization: 'Bearer ' + token, 'Notion-Version': '2022-06-28' } };
  if (isSend) {
    // 사진 업로드(multipart): 내용과 boundary 가 담긴 Content-Type 을 그대로 전달
    init.headers['Content-Type'] = request.headers.get('content-type') || '';
    init.body = await request.arrayBuffer();
  } else {
    init.headers['Content-Type'] = 'application/json';
    if (!['GET', 'HEAD'].includes(request.method)) init.body = await request.text();
  }
  try {
    const r = await fetch('https://api.notion.com/v1/' + path + u.search, init);
    return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json', 'Retry-After': r.headers.get('Retry-After') || '', ...CORS } });
  } catch (e) {
    return J({ message: 'Notion 서버에 연결하지 못했습니다' }, 502);
  }
}

export default {
  async fetch(request, env) {
    const p = new URL(request.url).pathname;
    if (p.startsWith('/api/notion/') || p === '/api/notion') return proxy(request);
    return env.ASSETS.fetch(request);
  },
};
