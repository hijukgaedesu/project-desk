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


// ---- 매일 자동 해빗 페이지 생성 (Workers 배포 + cron 전용) ----
// 필요한 설정: npx wrangler secret put NOTION_TOKEN / npx wrangler secret put NOTION_DB (DB id)
// 설정이 없으면 아무것도 하지 않습니다. 매일 00:05(KST)에 실행됩니다.
async function nf(env, path, method, body) {
  const r = await fetch('https://api.notion.com/v1/' + path, { method, headers: { Authorization: 'Bearer ' + env.NOTION_TOKEN, 'Notion-Version': '2022-06-28', 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return r.json();
}
async function queryAll(env, filter) {
  const out = []; let cur;
  for (let i = 0; i < 5; i++) {
    const r = await nf(env, 'databases/' + env.NOTION_DB + '/query', 'POST', { page_size: 100, start_cursor: cur, filter });
    (r.results || []).forEach((x) => out.push(x));
    if (!r.has_more) break; cur = r.next_cursor;
  }
  return out;
}
const rtx = (p) => ((p && p.rich_text) || []).map((t) => t.plain_text).join('');
const dueOn = (rule, dow) => rule === 'weekdays' ? dow > 0 && dow < 6 : rule === 'weekends' ? dow === 0 || dow === 6 : rule.startsWith('dow:') ? rule.slice(4).split(',').map(Number).includes(dow) : true;
export async function dailyHabits(env, now = Date.now()) {
  if (!env.NOTION_TOKEN || !env.NOTION_DB) return 'no-config';
  const k = new Date(now + 9 * 36e5), day = k.toISOString().slice(0, 10), dow = k.getUTCDay();
  const habits = await queryAll(env, { property: 'Type', select: { equals: 'habit' } });
  const rows = await queryAll(env, { and: [{ property: 'Date', date: { equals: day } }, { or: [{ property: 'Type', select: { equals: 'hchk' } }, { property: 'Type', select: { equals: 'hday' } }] }] });
  const has = new Set(rows.map((r) => (r.properties.Type && r.properties.Type.select && r.properties.Type.select.name) === 'hday' ? '@day' : rtx(r.properties.Project)));
  const mk = (properties) => nf(env, 'pages', 'POST', { parent: { database_id: env.NOTION_DB }, properties });
  const title = (t) => [{ text: { content: t } }];
  let n = 0, dueN = 0;
  for (const h of habits) {
    const p = h.properties, start = ((p.Date && p.Date.date && p.Date.date.start) || '').slice(0, 10);
    if (start && day < start) continue;
    if (!dueOn(rtx(p.Repeat) || 'daily', dow)) continue;
    dueN++;
    if (has.has(h.id)) continue;
    const nm = ((p.Name && p.Name.title) || []).map((t) => t.plain_text).join('');
    await mk({ Name: { title: title(nm) }, Type: { select: { name: 'hchk' } }, Project: { rich_text: title(h.id) }, Done: { checkbox: false }, Date: { date: { start: day } }, Slot: { date: { start: day } }, '프로젝트': { select: { name: nm.replace(/,/g, ' ') } } });
    n++;
  }
  if (dueN && !has.has('@day')) {
    await mk({ Name: { title: title(day.slice(5).replace('-', '/') + ' 해빗') }, Type: { select: { name: 'hday' } }, Done: { checkbox: false }, Date: { date: { start: day } }, Slot: { date: { start: day } }, Progress: { number: 0 }, '프로젝트': { select: { name: '해빗' } } });
    n++;
  }
  return n;
}

export default {
  async fetch(request, env) {
    const p = new URL(request.url).pathname;
    if (p.startsWith('/api/notion/') || p === '/api/notion') return proxy(request);
    return env.ASSETS.fetch(request);
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(dailyHabits(env));
  },
};
