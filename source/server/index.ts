// @ts-nocheck
/* Breakaway server helper (Supabase Edge Function "breakaway").
   Sign-up, account deletion, and each rider's own link to Strava.
   Set by the owner, as secrets: STRAVA_CLIENT_ID, STRAVA_CLIENT_SECRET, and for password emails
   MAIL_USER (a Gmail address) and MAIL_PASSWORD (its app password).
   Optional: GAME_URL (if the game moves; commas for several), STRAVA_API (if Strava's address changes),
   MAIL_HOST and MAIL_PORT (if the mail account is not Gmail; ports 25 and 587 are blocked here). */
import nodemailer from 'npm:nodemailer@6.9.16';
const HOME = 'https://adamcutler-byte.github.io/breakaway/';
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const token64 = () => b64(crypto.getRandomValues(new Uint8Array(24)));
const cKey = async env => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', enc.encode('breakaway-link:' + env.STRAVA_CLIENT_SECRET)), 'AES-GCM', false, ['encrypt', 'decrypt']);
const seal = async (env, o) => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await cKey(env), enc.encode(JSON.stringify(o)))), a = new Uint8Array(12 + c.length); a.set(iv); a.set(c, 12); return b64(a); };
const unseal = async (env, s) => { const a = un64(String(s)); return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: a.slice(0, 12) }, await cKey(env), a.slice(12)))); };
const games = env => String(env.GAME_URL || HOME).split(',').map(s => s.trim()).filter(Boolean).map(s => new URL(s));
const isGame = (env, u) => { try { const x = new URL(u); return games(env).some(g => g.origin === x.origin && x.pathname.startsWith(g.pathname.replace(/[^/]*$/, ''))); } catch { return false; } };
const pick = (json, legacy) => { try { const k = JSON.parse(json); return k.default || Object.values(k)[0] || legacy; } catch { return legacy; } };
const SECRET = env => pick(env.SUPABASE_SECRET_KEYS, env.SUPABASE_SERVICE_ROLE_KEY), PUBLIC = env => pick(env.SUPABASE_PUBLISHABLE_KEYS, env.SUPABASE_ANON_KEY);
const STRAVA = env => env.STRAVA_SITE || 'https://www.strava.com', API = env => env.STRAVA_API || 'https://www.strava.com/api/v3';
const ready = env => !!(env.STRAVA_CLIENT_ID && env.STRAVA_CLIENT_SECRET);
class Fail extends Error { constructor(status, code, text) { super(text); this.status = status; this.code = code; } }

/* database, with the server's own key */
async function db(env, method, path, body, prefer) {
  const k = SECRET(env), h = { apikey: k, 'Content-Type': 'application/json', Prefer: prefer || 'return=representation' };
  if (!k.startsWith('sb_')) h.Authorization = 'Bearer ' + k;
  const r = await fetch(env.SUPABASE_URL + '/rest/v1/' + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text();
  if (!r.ok) { console.error('db', method, path.split('?')[0], r.status, t.slice(0, 300)); throw new Fail(500, 'server', 'The server had a problem. Try again shortly.'); }
  return t ? JSON.parse(t) : [];
}
async function admin(env, method, path, body) {
  const k = SECRET(env), h = { apikey: k, 'Content-Type': 'application/json' };
  if (!k.startsWith('sb_')) h.Authorization = 'Bearer ' + k;
  const r = await fetch(env.SUPABASE_URL + '/auth/v1/admin/' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, j };
}
async function whoIs(env, req) {
  const a = req.headers.get('Authorization') || '';
  if (!/^Bearer .+\..+\./.test(a)) throw new Fail(401, 'signin', 'Sign in first.');
  const r = await fetch(env.SUPABASE_URL + '/auth/v1/user', { headers: { apikey: PUBLIC(env), Authorization: a } });
  const u = r.ok ? await r.json() : null;
  if (!u?.id) throw new Fail(401, 'signin', 'Sign in again.');
  return u.id;
}

/* ---- accounts ---- */
const rpc = (env, name, args) => db(env, 'POST', 'rpc/' + name, args);
const hash = async (env, s) => b64(new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', enc.encode('breakaway:' + SECRET(env)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode(s))));
const mails = env => !!(env.MAIL_USER && env.MAIL_PASSWORD);
const okPass = p => { if (p.length < 8 || enc.encode(p).length > 72) throw new Fail(400, 'password', 'Use a password of 8 to 72 characters.'); };
async function forgot(env, b) {
  const email = String(b.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new Fail(400, 'email', 'Enter the email you signed up with.');
  if (!mails(env)) throw new Fail(503, 'nomail', 'Password emails are not switched on yet. Ask whoever runs the game.');
  const n = new Uint32Array(1); do crypto.getRandomValues(n); while (n[0] >= 4294000000);
  const code = String(n[0] % 1000000).padStart(6, '0'), s = await rpc(env, 'start_reset', { p_email: email, p_hash: await hash(env, 'reset:' + email + ':' + code) });
  /* the answer is the same whether or not the email has an account */
  if (s === 'ok') try {
    const port = Number(env.MAIL_PORT) || 465;
    const t = nodemailer.createTransport({ host: env.MAIL_HOST || 'smtp.gmail.com', port, secure: true, auth: { user: env.MAIL_USER, pass: String(env.MAIL_PASSWORD).replace(/\s/g, '') }, connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 20000, ...(env.MAIL_TEST ? { tls: { rejectUnauthorized: false } } : {}) });
    await t.sendMail({ from: { name: 'Breakaway', address: env.MAIL_USER }, to: email, subject: `${code} is your Breakaway code`, text: `Your Breakaway password code is ${code}\n\nType it into the game within 15 minutes to choose a new password.\n\nIf you did not ask for this, ignore this email. Your password has not changed.` });
  } catch (e) { console.error('mail', e?.code || '', e?.responseCode || '', String(e?.message || e).slice(0, 200)); throw new Fail(502, 'mail', 'The email could not be sent. Try again in a few minutes.'); }
  return { ok: true };
}
async function reset(env, b) {
  const email = String(b.email || '').trim().toLowerCase(), code = String(b.code || '').replace(/\D/g, ''), password = String(b.password || '');
  okPass(password); if (code.length !== 6) throw new Fail(400, 'code', 'Enter the six-digit code from the email.');
  const uid = await rpc(env, 'use_reset', { p_email: email, p_hash: await hash(env, 'reset:' + email + ':' + code) });
  if (typeof uid !== 'string' || !uid) throw new Fail(400, 'code', 'That code is wrong or has run out. Check it, or send a new one.');
  const r = await admin(env, 'PUT', 'users/' + uid, { password });
  if (!r.ok) { const c = r.j.error_code || ''; if (/weak/.test(c)) throw new Fail(400, 'weak', 'That password is too easy to guess. Send a new code and try a longer one.'); console.error('reset', r.status, c); throw new Fail(502, 'server', 'The password could not be changed. Send a new code and try again.'); }
  return { ok: true };
}
async function signup(env, b, req) {
  const email = String(b.email || '').trim().toLowerCase(), password = String(b.password || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new Fail(400, 'email', 'That does not look like an email address.');
  okPass(password);
  if (!b.rider || typeof b.rider !== 'object' || Array.isArray(b.rider) || JSON.stringify(b.rider).length > 50000) throw new Fail(400, 'rider', 'The rider could not be read.');
  const invite = String(b.invite || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 30), from = req.headers.get('cf-connecting-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  if (!invite) throw new Fail(400, 'invite', 'Enter your invite code. Whoever runs the game can give you one.');
  const v = await rpc(env, 'check_invite', { p_who: (await hash(env, 'from:' + from)).slice(0, 24), p_code: invite });
  if (v === 'wait') throw new Fail(429, 'busy', 'Too many wrong codes. Try again in an hour.');
  if (v !== 'ok') throw new Fail(403, 'invite', 'That invite code is not right.');
  const hour = new Date(Date.now() - 3600e3).toISOString();
  if ((await db(env, 'GET', `profiles?select=user_id&created_at=gt.${hour}&limit=40`)).length >= 40) throw new Fail(429, 'busy', 'Lots of new riders right now. Try again in an hour.');
  const r = await admin(env, 'POST', 'users', { email, password, email_confirm: true });
  if (!r.ok) {
    const c = r.j.error_code || r.j.code || '';
    if (/exists/.test(c) || /already/i.test(r.j.msg || '')) throw new Fail(409, 'exists', 'That email already has an account. Sign in instead.');
    if (/weak_password/.test(c)) throw new Fail(400, 'password', 'That password is too easy to guess. Try a longer one.');
    if (/email/.test(c)) throw new Fail(400, 'email', 'That email address was not accepted.');
    console.error('signup', r.status, c); throw new Fail(502, 'server', 'The account could not be created. Try again shortly.');
  }
  try { await db(env, 'POST', 'profiles', { user_id: r.j.id, rider: b.rider }, 'return=minimal'); } catch (e) { await admin(env, 'DELETE', 'users/' + r.j.id); throw e; }
  await rpc(env, 'invite_used', { p_code: invite }).catch(() => {});
  return { ok: true };
}

/* ---- Strava ---- */
async function grant(env, extra) {
  const r = await fetch(STRAVA(env) + '/oauth/token', { method: 'POST', body: new URLSearchParams({ client_id: env.STRAVA_CLIENT_ID, client_secret: env.STRAVA_CLIENT_SECRET, ...extra }) });
  if (r.status === 403) throw new Fail(403, 'full', 'Strava will not accept more riders on Breakaway yet.');
  if (r.status === 400 || r.status === 401) throw new Fail(401, 'relink', 'Strava needs connecting again.');
  if (!r.ok) throw new Fail(502, 'strava', 'Strava did not answer. Try again shortly.');
  return r.json();
}
const linkOf = async (env, uid) => (await db(env, 'GET', `strava_links?user_id=eq.${uid}`))[0] || null;
async function access(env, l) {
  let t; try { t = await unseal(env, l.sealed); } catch { throw new Fail(401, 'relink', 'Strava needs connecting again.'); }
  if (t.e - Date.now() / 1000 > 900) return t.a;
  const n = await grant(env, { grant_type: 'refresh_token', refresh_token: t.r });
  await db(env, 'PATCH', `strava_links?user_id=eq.${l.user_id}`, { sealed: await seal(env, { r: n.refresh_token, a: n.access_token, e: n.expires_at }) }, 'return=minimal');
  return n.access_token;
}
async function revoke(env, l) {
  const t = await unseal(env, l.sealed);
  const r = await fetch(STRAVA(env) + '/oauth/revoke', { method: 'POST', headers: { Authorization: 'Basic ' + btoa(env.STRAVA_CLIENT_ID + ':' + env.STRAVA_CLIENT_SECRET) }, body: new URLSearchParams({ token: t.r, token_type_hint: 'refresh_token' }) });
  if (!r.ok) throw new Error('revoke ' + r.status);
}
const n0 = x => Math.max(0, Number(x) || 0);
function tcx(L, st) {
  const iso = i => new Date(st + i * 1000).toISOString(), kcal = Math.round(L.reduce((a, l) => a + n0(l[0]), 0) / 1000 / 4.184 / .24);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2" xmlns:x="http://www.garmin.com/xmlschemas/ActivityExtension/v2"><Activities><Activity Sport="Biking"><Id>${iso(0)}</Id><Lap StartTime="${iso(0)}"><TotalTimeSeconds>${L.length}</TotalTimeSeconds><DistanceMeters>${n0(L.at(-1)[3]).toFixed(1)}</DistanceMeters><Calories>${kcal}</Calories><Intensity>Active</Intensity><TriggerMethod>Manual</TriggerMethod><Track>${L.map((l, i) => `<Trackpoint><Time>${iso(i)}</Time><AltitudeMeters>${(Number(l[4]) || 0).toFixed(1)}</AltitudeMeters><DistanceMeters>${n0(l[3]).toFixed(1)}</DistanceMeters>${n0(l[2]) ? `<HeartRateBpm><Value>${Math.round(n0(l[2]))}</Value></HeartRateBpm>` : ''}<Cadence>${Math.min(254, Math.round(n0(l[1])))}</Cadence><Extensions><x:TPX><x:Watts>${Math.round(n0(l[0]))}</x:Watts></x:TPX></Extensions></Trackpoint>`).join('')}</Track></Lap></Activity></Activities></TrainingCenterDatabase>`;
}
async function sendOne(env, uid, a, ride) {
  const at = `rides?user_id=eq.${uid}&id=eq.${ride.id}`, set = o => db(env, 'PATCH', at, o, 'return=minimal');
  /* claim it, so two devices cannot send the same ride at once */
  const [r] = await db(env, 'PATCH', `${at}&strava_state=eq.${ride.strava_state}&strava_tried_at=${ride.strava_tried_at ? 'eq.' + encodeURIComponent(ride.strava_tried_at) : 'is.null'}&select=id,name,note,started_at,log,strava_upload`, { strava_state: 'sending', strava_tried_at: new Date().toISOString() });
  if (!r) return { id: ride.id, state: 'sending' };
  let up = r.strava_upload;
  if (!up) {
    const fd = new FormData();
    for (const [k, v] of Object.entries({ data_type: 'tcx', sport_type: 'VirtualRide', trainer: '1', external_id: r.id + '.tcx', name: r.name, description: r.note })) fd.append(k, v);
    fd.append('file', new Blob([tcx(r.log, Date.parse(r.started_at))], { type: 'application/xml' }), r.id + '.tcx');
    let x; try { x = await fetch(API(env) + '/uploads', { method: 'POST', headers: { Authorization: 'Bearer ' + a }, body: fd }); } catch { x = { ok: false, status: 0 }; }
    if (!x.ok) {
      await set({ strava_state: x.status === 400 ? 'refused' : 'failed' });
      if (x.status === 401) throw new Fail(401, 'relink', 'Strava needs connecting again.');
      if (x.status === 429) throw new Fail(429, 'busy', 'Strava is busy. The ride is saved and will be sent later.');
      return { id: r.id, state: x.status === 400 ? 'refused' : 'failed' };
    }
    const u = await x.json(); up = String(u.id_str || u.id); await set({ strava_upload: up });
  }
  for (let i = 0; i < 8; i++) {
    await new Promise(ok => setTimeout(ok, 1300));
    const x = await fetch(`${API(env)}/uploads/${up}`, { headers: { Authorization: 'Bearer ' + a } }).catch(() => null);
    if (!x?.ok) continue;
    const u = await x.json(), dup = /duplicate of.*?(?:activit(?:y|ies)[ /]*)(\d+)/i.exec(u.error || ''), act = u.activity_id ? String(u.activity_id_str || u.activity_id) : dup?.[1];
    if (act) { await set({ strava_state: 'done', strava_activity: act }); return { id: r.id, state: 'done', activity: act, duplicate: !!dup }; }
    if (u.error) { await set({ strava_state: 'refused' }); return { id: r.id, state: 'refused' }; }
  }
  await set({ strava_state: 'checking' }); return { id: r.id, state: 'checking' };
}
async function sync(env, uid, only) {
  const l = await linkOf(env, uid); if (!l || !ready(env)) return { linked: false, rides: [] };
  if (only && !/^[a-z0-9-]{4,40}$/.test(only)) throw new Fail(400, 'ride', 'Unknown ride.');
  if (!only && !l.auto) return { linked: true, rides: [] };
  const old = m => new Date(Date.now() - m * 60e3).toISOString();
  const rows = await db(env, 'GET', `rides?user_id=eq.${uid}&select=id,strava_state,strava_tried_at,strava_activity&order=started_at&limit=5&` + (only ? `id=eq.${only}` : `or=(strava_state.eq.new,and(strava_state.in.(failed,checking,sending),strava_tried_at.lt.${old(3)}))`));
  const out = []; let a;
  for (const r of rows) {
    if (r.strava_state === 'done') { out.push({ id: r.id, state: 'done', activity: r.strava_activity }); continue; }
    if (r.strava_state === 'refused' || r.strava_state === 'sending' && Date.parse(r.strava_tried_at) > Date.now() - 180e3) { out.push({ id: r.id, state: r.strava_state }); continue; }
    try { a ??= await access(env, l); out.push(await sendOne(env, uid, a, r)); }
    catch (e) { if (e.code === 'relink') await db(env, 'DELETE', `strava_links?user_id=eq.${uid}`, undefined, 'return=minimal'); throw e; }
  }
  return { linked: true, rides: out };
}
async function status(env, uid) { const l = await linkOf(env, uid); return { ready: ready(env), linked: !!l, who: l?.who || '', auto: l ? l.auto : true }; }
async function callback(env, url) {
  const nonce = url.searchParams.get('state') || '', q = `strava_handshakes?nonce=eq.${encodeURIComponent(nonce)}&sealed=is.null&made_at=gt.${new Date(Date.now() - 900e3).toISOString()}`;
  const [h] = /^[\w-]{20,60}$/.test(nonce) ? await db(env, 'DELETE', q) : [];
  const go = (to, o) => { const u = new URL(to); u.hash = new URLSearchParams(o).toString(); return new Response(null, { status: 302, headers: { Location: u.href, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } }); };
  if (!h) return go(games(env)[0].href, { strava_error: 'expired' });
  if (url.searchParams.get('error')) return go(h.back, { strava_error: 'denied' });
  if (!(url.searchParams.get('scope') || '').split(/[ ,]/).includes('activity:write')) return go(h.back, { strava_error: 'scope' });
  try {
    const t = await grant(env, { grant_type: 'authorization_code', code: url.searchParams.get('code') || '' }), ticket = token64();
    await db(env, 'POST', 'strava_handshakes', { nonce: ticket, user_id: h.user_id, back: h.back, sealed: await seal(env, { r: t.refresh_token, a: t.access_token, e: t.expires_at }), who: String(t.athlete?.firstname || '').slice(0, 30), athlete: t.athlete?.id ? String(t.athlete.id) : null }, 'return=minimal');
    return go(h.back, { strava_ticket: ticket });
  } catch (e) { return go(h.back, { strava_error: e.code === 'full' ? 'full' : 'failed' }); }
}

export async function handler(req, env) {
  const url = new URL(req.url), path = url.pathname.split('/').filter(Boolean).pop(), origin = req.headers.get('Origin') || '';
  const J = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...h } });
  if (req.method === 'GET') {
    if (path === 'callback') { try { return await callback(env, url); } catch (e) { console.error(e); return J({ error: 'server' }, 500); } }
    return J({ helper: 'Breakaway', strava: ready(env), email: mails(env), missing: ['STRAVA_CLIENT_ID', 'STRAVA_CLIENT_SECRET', 'MAIL_USER', 'MAIL_PASSWORD'].filter(k => !env[k]) });
  }
  const allowed = games(env).some(g => g.origin === origin), H = { Vary: 'Origin', ...(allowed ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST' } : {}) };
  if (!allowed) return J({ error: 'origin' }, 403, H);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: H });
  if (req.method !== 'POST') return J({ error: 'method' }, 405, H);
  try {
    const text = await req.text(); if (text.length > 60000) throw new Fail(413, 'size', 'Too much data.');
    let b; try { b = text ? JSON.parse(text) : {}; } catch { throw new Fail(400, 'json', 'Unreadable request.'); }
    if (path === 'signup') return J(await signup(env, b, req), 200, H);
    if (path === 'forgot') return J(await forgot(env, b), 200, H);
    if (path === 'reset') return J(await reset(env, b), 200, H);
    const uid = await whoIs(env, req);
    if (path === 'status') return J(await status(env, uid), 200, H);
    if (path === 'sync') return J(await sync(env, uid, b.id ? String(b.id) : ''), 200, H);
    if (path === 'start') {
      if (!ready(env)) throw new Fail(503, 'setup', 'Strava is not switched on yet.');
      if (!isGame(env, b.back)) throw new Fail(400, 'back', 'Unknown game address.');
      await db(env, 'DELETE', `strava_handshakes?user_id=eq.${uid}`, undefined, 'return=minimal');
      const nonce = token64(); await db(env, 'POST', 'strava_handshakes', { nonce, user_id: uid, back: String(b.back).split('#')[0] }, 'return=minimal');
      return J({ url: STRAVA(env) + '/oauth/authorize?' + new URLSearchParams({ client_id: env.STRAVA_CLIENT_ID, redirect_uri: (env.PUBLIC_FN || env.SUPABASE_URL + '/functions/v1/breakaway') + '/callback', response_type: 'code', approval_prompt: 'auto', scope: 'activity:write', state: nonce }) }, 200, H);
    }
    if (path === 'finish') {
      const t = String(b.ticket || ''); if (!/^[\w-]{20,60}$/.test(t)) throw new Fail(400, 'expired', 'That Strava link had expired. Connect again.');
      const [h] = await db(env, 'DELETE', `strava_handshakes?nonce=eq.${t}&user_id=eq.${uid}&sealed=not.is.null&made_at=gt.${new Date(Date.now() - 900e3).toISOString()}`);
      if (!h) throw new Fail(400, 'expired', 'That Strava link had expired. Connect again.');
      await db(env, 'POST', 'strava_links?on_conflict=user_id', { user_id: uid, sealed: h.sealed, who: h.who, athlete: h.athlete, auto: true, linked_at: new Date().toISOString() }, 'resolution=merge-duplicates,return=minimal');
      return J(await status(env, uid), 200, H);
    }
    if (path === 'auto') { await db(env, 'PATCH', `strava_links?user_id=eq.${uid}`, { auto: !!b.on }, 'return=minimal'); return J(await status(env, uid), 200, H); }
    if (path === 'disconnect' || path === 'delete') {
      const l = await linkOf(env, uid); let told = true;
      if (l) { try { await revoke(env, l); } catch (e) { told = false; console.error('revoke', e.message); } await db(env, 'DELETE', `strava_links?user_id=eq.${uid}`, undefined, 'return=minimal'); }
      if (path === 'delete') { const r = await admin(env, 'DELETE', 'users/' + uid); if (!r.ok) throw new Fail(502, 'server', 'The account could not be deleted. Try again shortly.'); }
      return J({ ok: true, told }, 200, H);
    }
    throw new Fail(404, 'path', 'Not found');
  } catch (e) {
    const known = e instanceof Fail; if (!known) console.error(e);
    return J({ error: known ? e.code : 'failed', text: known ? e.message : 'Something went wrong. Try again.' }, known ? e.status : 500, H);
  }
}
if (globalThis.Deno?.serve) Deno.serve(r => handler(r, Deno.env.toObject()));
