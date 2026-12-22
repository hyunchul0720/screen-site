// 광고 클릭 기록 저장소 (Redis)
//   click:{id}      → JSON 문자열 (90일 뒤 자동 삭제)
//   clicks          → 정렬 집합(score = 클릭 시각)
//   click-blocked   → 해시(ip → 네이버에 노출 제한 등록했다고 표시한 시각)
import { pipeline, redis } from './redis.js';

export const KEEP_DAYS = 90;
const KEEP_SECONDS = KEEP_DAYS * 24 * 60 * 60;
export const ID_RE = /^[0-9a-f-]{36}$/;
export const ACTIONS = ['tel', 'sms', 'form', 'blog'];

const key = (id) => `click:${id}`;

export async function saveClick(click) {
  const ts = Date.parse(click.at);
  await pipeline([
    ['SET', key(click.id), JSON.stringify(click), 'EX', KEEP_SECONDS],
    ['ZADD', 'clicks', ts, click.id],
    ['ZREMRANGEBYSCORE', 'clicks', '-inf', ts - KEEP_SECONDS * 1000],
  ]);
}

/** 머문 시간·상담 행동 갱신 (페이지를 떠날 때 보내는 값) */
export async function touchClick(id, { dwell, action }) {
  const raw = await redis('GET', key(id));
  if (!raw) return false;
  const c = JSON.parse(raw);
  if (Number.isFinite(dwell)) c.dwell = Math.max(c.dwell || 0, Math.min(Math.round(dwell), 3600));
  if (action && !c.actions.includes(action)) c.actions.push(action);
  await redis('SET', key(id), JSON.stringify(c), 'KEEPTTL');
  return true;
}

export async function listClicks(sinceMs, limit = 5000) {
  const ids = await redis('ZRANGE', 'clicks', '+inf', sinceMs, 'BYSCORE', 'REV', 'LIMIT', 0, limit);
  if (!ids || ids.length === 0) return [];
  const values = await redis('MGET', ...ids.map(key));
  return values
    .map((v) => { try { return v ? JSON.parse(v) : null; } catch { return null; } })
    .filter(Boolean);
}

export async function blockedIps() {
  const flat = (await redis('HGETALL', 'click-blocked')) || [];
  const out = {};
  for (let i = 0; i < flat.length; i += 2) out[flat[i]] = flat[i + 1];
  return out;
}

export async function setBlocked(ip, blocked) {
  if (blocked) await redis('HSET', 'click-blocked', ip, new Date().toISOString());
  else await redis('HDEL', 'click-blocked', ip);
}
