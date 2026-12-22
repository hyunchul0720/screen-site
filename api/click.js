// Vercel Serverless Function: POST /api/click
// 광고(파워링크 등)를 눌러 들어온 방문을 기록합니다. 부정클릭 확인용.
//   { type: 'visit', ...광고 파라미터 }  → 새 기록, { id } 반환
//   { type: 'touch', id, dwell?, action? } → 머문 시간·상담 행동 갱신
import crypto from 'node:crypto';
import { readBody } from './_lib/auth.js';
import { ACTIONS, ID_RE, saveClick, touchClick } from './_lib/clicks.js';
import { hasRedis, redis } from './_lib/redis.js';

const MAX_PER_MINUTE = 30; // 같은 IP가 1분에 보낼 수 있는 기록 수 (도배 방지)

const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);

function ipOf(req) {
  const h = req.headers;
  return clean(h['x-real-ip'] || String(h['x-forwarded-for'] || '').split(',')[0], 64) || 'unknown';
}

function header(req, name) {
  try { return clean(decodeURIComponent(req.headers[name] || ''), 60); } catch { return clean(req.headers[name], 60); }
}

function deviceOf(ua) {
  if (/iPad|Tablet/i.test(ua)) return '태블릿';
  if (/Mobi|Android|iPhone/i.test(ua)) return '모바일';
  return 'PC';
}

function hostOf(url) {
  try { return new URL(url).hostname.slice(0, 80); } catch { return ''; }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false });
  }
  if (!hasRedis()) return res.status(200).json({ ok: true, stored: false });

  const body = readBody(req);
  if (!body || typeof body !== 'object') return res.status(400).json({ ok: false });
  const ip = ipOf(req);

  try {
    const rl = `click-rl:${ip}`;
    const n = await redis('INCR', rl);
    if (n === 1) await redis('EXPIRE', rl, 60);
    if (n > MAX_PER_MINUTE) return res.status(429).json({ ok: false });

    if (body.type === 'touch') {
      if (!ID_RE.test(String(body.id || ''))) return res.status(400).json({ ok: false });
      const action = ACTIONS.includes(body.action) ? body.action : null;
      await touchClick(body.id, { dwell: Number(body.dwell), action });
      return res.status(200).json({ ok: true });
    }

    if (body.type !== 'visit') return res.status(400).json({ ok: false });
    const p = body.params && typeof body.params === 'object' ? body.params : {};
    const ua = clean(req.headers['user-agent'], 300);
    const click = {
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      ip,
      device: deviceOf(ua),
      ua,
      source: clean(body.source, 20),
      keyword: clean(p.n_query || p.n_keyword || p.utm_term || p.keyword, 100),
      rank: clean(p.n_rank, 10),
      media: clean(p.n_media, 30),
      campaign: clean(p.n_campaign_type || p.utm_campaign, 60),
      adGroup: clean(p.n_ad_group, 60),
      ad: clean(p.n_ad, 60),
      referrer: hostOf(body.referrer),
      country: header(req, 'x-vercel-ip-country'),
      region: header(req, 'x-vercel-ip-country-region'),
      city: header(req, 'x-vercel-ip-city'),
      dwell: 0,
      actions: [],
    };
    await saveClick(click);
    return res.status(200).json({ ok: true, id: click.id });
  } catch (err) {
    console.error('[click]', err);
    return res.status(500).json({ ok: false });
  }
}
