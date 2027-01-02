// The pages on a real local Postgres, with a small stand-in for Supabase's web address. Never points at the live project.
// node server.mjs <port>   (PGDATABASE and friends say which database; needs: npm install pg)
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { join, extname, dirname } from 'node:path'; import { fileURLToPath } from 'node:url'; import { randomUUID } from 'node:crypto'; import { createRequire } from 'node:module';
const pg = createRequire(process.cwd() + '/')('pg'), port = +process.argv[2] || 8123, root = join(dirname(fileURLToPath(import.meta.url)), '..'), pool = new pg.Pool({ max: 8 });
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
async function as(token, sql, args) {
  const c = await pool.connect();
  try { await c.query('begin'); await c.query(`select set_config('test.uid', $1, true)`, [token || '']); await c.query(`set local role ${token ? 'authenticated' : 'anon'}`); const r = await c.query(sql, args); await c.query('commit'); return r.rows; }
  catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
}
http.createServer(async (q, s) => {
  const u = new URL(q.url, 'http://x'), token = q.headers.authorization?.slice(7), send = (c, d) => { s.writeHead(c, { 'content-type': 'application/json' }); s.end(JSON.stringify(d)); };
  let b = ''; for await (const d of q) b += d; const body = b ? JSON.parse(b) : {};
  try {
    if (u.pathname === '/auth/v1/signup') { const id = randomUUID(); await pool.query('insert into auth.users values ($1)', [id]); return send(200, { access_token: id, refresh_token: id, user: { id }, expires_in: 3600 }); }
    if (u.pathname === '/rest/v1/lb_devices') return send(200, q.method === 'POST' ? (await as(token, 'insert into lb_devices (name, code) values ($1, $2)', [body.name, body.code]), null) : await as(token, 'select code from lb_devices where user_id = auth.uid()'));
    if (u.pathname.startsWith('/rest/v1/rpc/')) { const f = u.pathname.slice(13), k = Object.keys(body); if (!/^\w+$/.test(f)) return send(404, {}); const r = await as(token, `select public.${f}(${k.map((n, i) => `${n} => $${i + 1}`).join(',')}) r`, k.map(n => body[n] && typeof body[n] === 'object' ? JSON.stringify(body[n]) : body[n])); return send(200, r[0].r === '' ? null : typeof r[0].r === 'string' && /^\d+$/.test(r[0].r) ? +r[0].r : r[0].r); }
    let text = await readFile(join(root, decodeURIComponent(u.pathname).replace(/^\/table/, '').replace(/\/$/, '/index.html')));
    if (/\.(html|js)$/.test(u.pathname) || u.pathname.endsWith('/')) text = text.toString().replaceAll('https://ihtktxfeuxivwaupeadd.supabase.co', `http://127.0.0.1:${port}`);
    s.writeHead(200, { 'content-type': types[extname(u.pathname)] || 'text/html' }); s.end(text);
  } catch (e) { if (e.code === 'ENOENT') { s.writeHead(404); s.end(); } else send(400, { message: e.message }); }
}).listen(port, '127.0.0.1', () => console.log('up'));
