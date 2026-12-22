// /api/admin/clicks  (관리자 전용)
//   GET   ?days=1|7|30|90 → 광고 클릭 기록 + 노출 제한 등록 표시한 IP
//   PATCH { ip, blocked }  → "네이버에 등록함" 표시 / 해제
import { readBody, requireAdmin } from '../_lib/auth.js';
import { blockedIps, KEEP_DAYS, listClicks, setBlocked } from '../_lib/clicks.js';
import { hasRedis } from '../_lib/redis.js';

const DAY = 24 * 60 * 60 * 1000;

export default async function handler(req, res) {
  if (!requireAdmin(req, res)) return;
  if (!hasRedis()) {
    return res.status(503).json({ ok: false, code: 'NO_DB', error: '데이터베이스(Upstash Redis)가 연결되지 않았습니다.' });
  }
  try {
    if (req.method === 'GET') {
      const days = Math.min(Math.max(parseInt(req.query?.days, 10) || 7, 1), KEEP_DAYS);
      // '오늘'은 한국 시간 자정부터
      const now = Date.now();
      const kstMidnight = now - ((now + 9 * 60 * 60 * 1000) % DAY);
      const since = kstMidnight - (days - 1) * DAY;
      const [clicks, blocked] = await Promise.all([listClicks(since), blockedIps()]);
      return res.status(200).json({ ok: true, clicks, blocked, keepDays: KEEP_DAYS });
    }
    if (req.method === 'PATCH') {
      const body = readBody(req);
      const ip = String(body?.ip || '');
      if (!/^[0-9a-fA-F.:]{3,64}$/.test(ip)) return res.status(400).json({ ok: false, error: '잘못된 IP입니다.' });
      await setBlocked(ip, Boolean(body.blocked));
      return res.status(200).json({ ok: true });
    }
    res.setHeader('Allow', 'GET, PATCH');
    return res.status(405).json({ ok: false, error: '허용되지 않은 요청입니다.' });
  } catch (err) {
    console.error('[admin/clicks]', err);
    return res.status(500).json({ ok: false, error: '처리 중 오류가 발생했습니다.' });
  }
}
