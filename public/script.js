// ==========================================================
// 럭키방충망 — 홈페이지 스크립트
// ==========================================================

// 관리자 화면에서 바꾼 연락처·사업자 정보를 불러와 페이지에 반영
const DEFAULTS = {
  phone: '010-4582-4677',
  sms: '010-4582-4677',
  blogPrefix: 'https://blog.naver.com/',
};
const digits = (v) => String(v).replace(/[^0-9+]/g, '');
const contact = { phone: DEFAULTS.phone, sms: digits(DEFAULTS.sms), onChange: null };

function replaceText(from, to) {
  if (!from || !to || from === to) return;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeValue.includes(from)) n.nodeValue = n.nodeValue.split(from).join(to);
  }
}

// 휴대폰에서는 네이버 블로그를 모바일 화면(m.blog.naver.com)으로 열기
const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
  || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)); // 아이패드
function mobileBlogLinks() {
  if (!isMobile) return;
  document.querySelectorAll('a[href*="//blog.naver.com/"]').forEach((a) => {
    a.href = a.href.replace('//blog.naver.com/', '//m.blog.naver.com/');
  });
}
mobileBlogLinks();

async function applySettings() {
  try {
    const res = await fetch('/api/settings');
    if (!res.ok) return;
    const { settings: s } = await res.json();
    if (!s) return;
    if (s.phone) {
      document.querySelectorAll('a[href^="tel:"]').forEach((a) => { a.href = `tel:${digits(s.phone)}`; });
      document.querySelectorAll('a[title^="전화 "]').forEach((a) => { a.title = `전화 ${s.phone}`; });
      contact.phone = s.phone;
    }
    if (s.sms) {
      document.querySelectorAll('a[href^="sms:"]').forEach((a) => { a.href = `sms:${digits(s.sms)}`; });
      contact.sms = digits(s.sms);
    }
    // 화면에 적힌 번호 글자 바꾸기 (전화·문자 번호가 같을 때를 고려해 한 번만)
    if (s.phone) replaceText(DEFAULTS.phone, s.phone);
    else if (s.sms) replaceText(DEFAULTS.sms, s.sms);
    if (/^https:\/\//.test(s.blogUrl || '')) {
      document.querySelectorAll(`a[href^="${DEFAULTS.blogPrefix}"]`).forEach((a) => {
        a.href = s.blogUrl;
        if (a.textContent.trim().startsWith('blog.naver.com')) a.textContent = s.blogUrl.replace(/^https:\/\//, '');
      });
    }
    document.querySelectorAll('[data-setting]').forEach((node) => {
      const v = s[node.dataset.setting];
      if (v) node.textContent = v;
    });
    mobileBlogLinks();
    if (contact.onChange) contact.onChange();
  } catch {
    /* 로컬 파일로 열었거나 서버 오류 — 기본값 유지 */
  }
}

{
  const mb = document.getElementById('mbtn');
  const mn = document.getElementById('mnav');
  const setMenu = open => { mb.setAttribute('aria-expanded', String(open)); mb.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기'); mn.hidden = !open; };
  mb.addEventListener('click', () => setMenu(mn.hidden));
  const groups = [...mn.querySelectorAll('details')];
  groups.forEach(d => d.addEventListener('toggle', () => {
    if (d.open) groups.forEach(o => { if (o !== d) o.open = false; });
  }));
  mn.addEventListener('click', e => { if (e.target.closest('a')) { setMenu(false); groups.forEach(o => { o.open = false; }); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !mn.hidden) { setMenu(false); mb.focus(); } });
  document.addEventListener('click', e => { if (!mn.hidden && !e.target.closest('.top')) setMenu(false); });

  const SV = {
    mesh: { n: '방충망 교체·제작', d: '찢어지거나 늘어진 망은 교체, 틀이 상했으면 새로 제작' },
    mohair: { n: '샷시 모헤어 교체', d: '눌리고 빠진 모헤어를 새것으로 바꿔 틈을 막음' },
    handle: { n: '샷시 손잡이 교체', d: '헐거운 잠금장치를 바꿔 창이 꽉 닫히게' }
  };
  const boxes = [...document.querySelectorAll('.sy input')];
  const rec = document.getElementById('rec');
  const go = document.getElementById('toQuote');
  const note = document.getElementById('toQuoteNote');
  const noteText = note.textContent;
  const TYPE = { mesh: '방충망 교체', mohair: '샷시 모헤어 교체', handle: '창문 손잡이·크리센트 교체' };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // 지금 고른 증상과 추천 시공
  const result = () => {
    const on = boxes.filter(b => b.checked);
    const keys = [...new Set(on.flatMap(b => b.dataset.s.split(' ')))];
    const recs = keys.map(k => SV[k]);
    if (on.some(b => b.dataset.w)) recs.unshift({ n: '외풍차단 점검', d: '바람이 들어오는 곳을 현장에서 함께 확인' });
    return {
      symptoms: on.map(b => b.nextElementSibling.textContent.trim()),
      recommend: recs.map(r => r.n),
      recs,
      type: keys.length === 1 ? TYPE[keys[0]] : keys.length > 1 ? '여러 품목 함께' : ''
    };
  };
  const update = () => {
    const r = result();
    rec.innerHTML = r.recs.length
      ? r.recs.map(x => `<li><b>${esc(x.n)}</b><span>${esc(x.d)}</span></li>`).join('')
      : '<li class="empty">해당하는 증상을 골라 주세요. 잘 모르겠으면 바로 견적 신청서를 남기거나 창문 사진을 문자로 보내주셔도 됩니다.</li>';
    note.textContent = noteText;
    note.classList.remove('warn');
  };
  boxes.forEach(b => b.addEventListener('change', update));
  go.addEventListener('click', (e) => {
    const r = result();
    if (!r.symptoms.length) {
      e.preventDefault();
      note.textContent = '증상을 하나 이상 골라 주세요. 증상 없이 바로 신청하셔도 됩니다.';
      note.classList.add('warn');
      return;
    }
    // 견적 신청서에 결과 넘기기 (아래 견적 신청서 코드가 받음)
    document.getElementById('quote').dispatchEvent(new CustomEvent('symptoms', { detail: r }));
  });
  update();
}
{
  const pages = [...document.querySelectorAll('.dpage')];
  const route = () => {
    // 예전 주소(#d-r-mohair)는 하나로 합친 모헤어 페이지로
    if (location.hash === '#d-r-mohair') history.replaceState(null, '', '#d-mohair');
    const id = decodeURIComponent(location.hash.slice(1));
    const pg = pages.find(p => p.id === id);
    const was = document.body.classList.contains('dopen');
    pages.forEach(p => p.classList.toggle('on', p === pg));
    document.body.classList.toggle('dopen', !!pg);
    if (pg) {
      document.title = pg.dataset.t + ' | 럭키방충망';
      window.scrollTo({ top: 0, behavior: 'instant' });
    } else {
      document.title = '럭키방충망';
      const el = id && document.getElementById(id);
      if (el && was) requestAnimationFrame(() => el.scrollIntoView({ behavior: 'instant' }));
    }
  };
  // 상세 페이지의 '…로' 돌아가기 링크를 들어온 곳에 맞추기 (예: 샷시 리폼에서 연 모헤어 페이지)
  const BACK = { service: '시공 서비스로', mesh: '방충망 종류로', door: '현관 방충망으로', reform: '샷시 리폼으로' };
  pages.forEach(p => { const b = p.querySelector('.back'); if (b) b.dataset.orig = b.getAttribute('href') + '|' + b.textContent; });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#d-"]');
    const pg = a && pages.find(p => '#' + p.id === a.getAttribute('href'));
    const back = pg && pg.querySelector('.back');
    if (!back) return;
    let from = a.closest('section[id]')?.id;
    if (a.closest('#mnav')) from = a.closest('details')?.querySelector('.sub a')?.getAttribute('href').slice(1);
    const [href, text] = back.dataset.orig.split('|');
    if (BACK[from]) { back.href = '#' + from; back.textContent = BACK[from]; }
    else if (!a.closest('.dpage')) { back.href = href; back.textContent = text; }
  });
  addEventListener('hashchange', route);
  route();
}
{
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('rvon');
    const groups = [
      ['.cards .card', .08], ['.svc-band .head', 0], ['.svc figure', 0], ['.svc > div', .15], ['.mesh-band .head', 0], ['.mcard', .1], ['.mesh-foot', 0],
      ['.cases .head', 0], ['.grid .case', .08], ['.chk .cgrid > div:first-child > h2, .chk .lead', 0],
      ['.sy li', .05], ['.res', .1], ['#process h2, #process .lead', 0], ['.steps li', .18],
      ['#faq h2', 0], ['.qa', .07], ['.cg > *', .12], ['.dpage .back, .dpage .tag, .dpage h1, .dlead', .08], ['.dpage .pic', 0], ['.dbox', .15], ['.dnote', 0], ['.dcta', 0], ['.drel', 0]
    ];
    const io = new IntersectionObserver(es => {
      es.forEach(e => {
        if (!e.isIntersecting) return;
        const el = e.target;
        io.unobserve(el);
        el.classList.add('in');
        const ms = 800 + parseFloat(el.style.getPropertyValue('--d') || 0) * 1000;
        setTimeout(() => { el.classList.remove('rv', 'in'); el.style.removeProperty('--d'); }, ms + 100);
      });
    }, { threshold: .12, rootMargin: '0px 0px -8% 0px' });
    groups.forEach(([sel, step]) => {
      document.querySelectorAll(sel).forEach(el => {
        const sib = el.parentElement ? [...el.parentElement.children].filter(c => c.matches(sel)) : [el];
        const i = Math.max(0, sib.indexOf(el));
        if (step) el.style.setProperty('--d', (i * step).toFixed(2) + 's');
        el.classList.add('rv');
        io.observe(el);
      });
    });
  }
}

// 서비스 상세 페이지의 상담 영역에 "온라인 견적 신청" 버튼 추가 (품목 자동 선택)
{
  const typeSelect = document.getElementById('quote')?.elements.type;
  const MAP = {
    'd-mesh-replace': '방충망 교체', 'd-mesh-make': '방충망 제작', 'd-aluminum': '방충망 교체',
    'd-fine': '미세방충망', 'd-blacksten': '블랙스텐 방충망', 'd-pet': '반려동물 방충망',
    'd-roll': '현관 방충망 (롤·주름·방범)', 'd-pleat': '현관 방충망 (롤·주름·방범)',
    'd-guard': '현관 방충망 (롤·주름·방범)', 'd-folding': '현관 방충망 (롤·주름·방범)',
    'd-mohair': '샷시 모헤어 교체', 'd-draft': '외풍차단',
    'd-r-handle': '창문 손잡이·크리센트 교체', 'd-r-crescent': '창문 손잡이·크리센트 교체',
    'd-r-roller': '창문 바퀴(롤러) 교체', 'd-sash': '샷시 수리',
  };
  document.querySelectorAll('.dpage').forEach((pg) => {
    const row = pg.querySelector('.dcta .row');
    if (!row || !typeSelect) return;
    const a = document.createElement('a');
    a.className = 'btn o';
    a.href = '#reserve';
    a.textContent = '온라인 견적 신청';
    a.addEventListener('click', () => { if (MAP[pg.id]) typeSelect.value = MAP[pg.id]; });
    row.appendChild(a);
  });
}

// 온라인 견적 신청서 → /api/quote (관리자 화면에서 확인)
{
  const form = document.getElementById('quote');
  const msg = document.getElementById('form-msg');
  const btn = form.querySelector('button[type="submit"]');
  const btnHTML = btn.innerHTML;
  const dateInput = form.elements.date;
  const today = new Date();
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  dateInput.min = today.toISOString().slice(0, 10);

  const show = (text, type) => { msg.textContent = text; msg.className = `form-msg ${type}`; };

  // 증상 체크에서 넘어온 결과 (다시 입력하지 않도록 자동으로 채움)
  const fc = document.getElementById('fromchk');
  const setFromCheck = (r) => {
    const has = !!(r && r.symptoms.length);
    fc.hidden = !has;
    form.elements.symptoms.value = has ? r.symptoms.join(', ') : '';
    form.elements.recommend.value = has ? r.recommend.join(', ') : '';
    document.getElementById('fcSym').textContent = form.elements.symptoms.value;
    document.getElementById('fcRec').textContent = form.elements.recommend.value || '현장 확인 후 안내';
    if (has && r.type) form.elements.type.value = r.type;
  };
  form.addEventListener('symptoms', (e) => setFromCheck(e.detail));
  document.getElementById('fromchkClear').addEventListener('click', () => setFromCheck(null));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form).entries());
    data.agree = form.elements.agree.checked;
    btn.disabled = true;
    btn.textContent = '보내는 중…';
    msg.className = 'form-msg';
    try {
      const res = await fetch('/api/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) throw new Error(json.error || '전송에 실패했습니다.');
      show('신청되었습니다. 확인하는 대로 연락드리겠습니다.', 'ok');
      adClick.act('form');
      form.reset();
      setFromCheck(null);
    } catch (err) {
      show(`${err.message} 전화(${contact.phone})나 문자로 문의해 주세요.`, 'err');
    } finally {
      btn.disabled = false;
      btn.innerHTML = btnHTML;
    }
  });
}

// 광고 클릭 기록 (부정클릭 확인용)
// 네이버 검색광고 '자동 추적 URL 파라미터'(n_query 등)나 utm 값이 붙은 주소로 들어왔을 때만 기록합니다.
const adClick = (() => {
  const AD_KEYS = ['n_media', 'n_query', 'n_rank', 'n_ad_group', 'n_ad', 'n_keyword', 'n_keyword_id', 'n_campaign_type',
    'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'gclid', 'keyword'];
  const q = new URLSearchParams(location.search);
  const params = {};
  AD_KEYS.forEach((k) => { if (q.get(k)) params[k] = q.get(k).slice(0, 120); });
  const medium = (params.utm_medium || '').toLowerCase();
  const isNaver = Object.keys(params).some((k) => k.startsWith('n_')) || q.has('NaPm') || /naver/i.test(params.utm_source || '');
  const isAd = isNaver || params.gclid || ['cpc', 'ppc', 'paid', 'ad', 'powerlink'].includes(medium);
  if (!isAd || !location.protocol.startsWith('http')) return { act() {} };

  const source = isNaver ? 'naver' : params.gclid ? 'google' : (params.utm_source || 'ad').slice(0, 20);
  const started = Date.now();
  const store = (() => { try { return sessionStorage; } catch { return null; } })();
  const seenKey = `ad-click:${location.search}`;
  let id = store?.getItem(seenKey) || null; // 새로고침은 새 클릭으로 세지 않음
  const pending = [];

  const send = (data, beacon = false) => {
    const body = JSON.stringify(data);
    if (beacon && navigator.sendBeacon) {
      navigator.sendBeacon('/api/click', new Blob([body], { type: 'application/json' }));
      return Promise.resolve(null);
    }
    return fetch('/api/click', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true })
      .then((r) => r.json()).catch(() => null);
  };

  if (!id) {
    send({ type: 'visit', source, params, referrer: document.referrer }).then((r) => {
      if (!r?.id) return;
      id = r.id;
      store?.setItem(seenKey, id);
      pending.splice(0).forEach((a) => send({ type: 'touch', id, action: a }));
    });
  }
  const dwell = () => (Date.now() - started) / 1000;
  addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && id) send({ type: 'touch', id, dwell: dwell() }, true);
  });
  addEventListener('pagehide', () => { if (id) send({ type: 'touch', id, dwell: dwell() }, true); });

  const act = (action) => {
    if (id) send({ type: 'touch', id, action, dwell: dwell() });
    else pending.push(action);
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a) return;
    const href = a.getAttribute('href');
    if (href.startsWith('tel:')) act('tel');
    else if (href.startsWith('sms:')) act('sms');
    else if (href.includes('blog.naver.com')) act('blog');
  });
  return { act };
})();

document.getElementById('year').textContent = new Date().getFullYear();
if (location.protocol.startsWith('http')) applySettings();
