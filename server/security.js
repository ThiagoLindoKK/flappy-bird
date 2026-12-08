import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';
export function secret() {
  const key = process.env.GAME_SECRET;
  if (!key || key.length < 32) throw Object.assign(Error('Configure GAME_SECRET no servidor.'), {status:503});
  return key;
}
export function sign(value) {
  const body = Buffer.from(JSON.stringify(value)).toString('base64url');
  return body + '.' + createHmac('sha256', secret()).update(body).digest('base64url');
}
export function verify(token) {
  if (typeof token !== 'string' || token.length > 4096) throw Error('Token inválido.');
  const [body, sig, extra] = token.split('.');
  if (!body || !sig || extra) throw Error('Token inválido.');
  const expected = createHmac('sha256', secret()).update(body).digest();
  const actual = Buffer.from(sig, 'base64url');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw Error('Token inválido.');
  return JSON.parse(Buffer.from(body, 'base64url').toString());
}
export const uuid = v => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
export function player(req, res) {
  const cookie = String(req.headers.cookie || '').split(';').map(s=>s.trim()).find(s=>s.startsWith('natal_player='));
  try { const p = verify(cookie?.slice(13)); if (p.kind === 'player' && uuid(p.id)) return p.id; } catch {}
  const id = randomUUID();
  res.setHeader('Set-Cookie', `natal_player=${sign({kind:'player',id})}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${process.env.VERCEL ? '; Secure' : ''}`);
  return id;
}
export function normalizeName(value) {
  const name = typeof value === 'string' ? value.normalize('NFC').trim().replace(/\s+/g,' ') : '';
  if (!/^[\p{L}\p{N} _.-]{2,20}$/u.test(name)) throw Object.assign(Error('Use um apelido de 2 a 20 letras, números, espaços, _ . ou -.'),{status:400});
  return name;
}
export function ipKey(req) {
  const ip = req.headers['x-vercel-forwarded-for'] || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown';
  return createHmac('sha256',secret()).update(String(ip).split(',')[0].trim()).digest('hex').slice(0,32);
}
