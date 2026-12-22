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
  const msg = document.getElementById('msg');
  const area = document.getElementById('area');
  const sms = document.getElementById('smsGo');
  const cp = document.getElementById('copyGo');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const setSms = () => { sms.href = 'sms:' + contact.sms + '?&body=' + encodeURIComponent(msg.value); };
  const update = () => {
    const on = boxes.filter(b => b.checked);
    const keys = [...new Set(on.flatMap(b => b.dataset.s.split(' ')))];
    const draft = on.some(b => b.dataset.w);
    const items = keys.map(k => `<li><b>${esc(SV[k].n)}</b><span>${esc(SV[k].d)}</span></li>`);
    if (draft) items.unshift('<li><b>외풍차단 점검</b><span>바람이 들어오는 곳을 현장에서 함께 확인</span></li>');
    rec.innerHTML = items.length ? items.join('') : '<li class="empty">해당하는 증상을 골라 주세요. 잘 모르겠으면 창문 사진만 보내주셔도 됩니다.</li>';
    const lines = ['안녕하세요, 럭키방충망 홈페이지 보고 연락드립니다.'];
    if (on.length) lines.push('증상: ' + on.map(b => b.nextElementSibling.textContent.trim()).join(', '));
    if (keys.length) lines.push('문의: ' + keys.map(k => SV[k].n).join(', '));
    lines.push('지역: ' + area.value.trim());
    lines.push('창문 사진 함께 보내드립니다.');
    msg.value = lines.join('\n');
    setSms();
  };
  boxes.forEach(b => b.addEventListener('change', update));
  area.addEventListener('input', update);
  msg.addEventListener('input', setSms);
  cp.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(msg.value); cp.textContent = '복사했어요'; }
    catch (e) { msg.focus(); msg.select(); cp.textContent = '선택됨, 직접 복사해 주세요'; }
    setTimeout(() => { cp.textContent = '문구 복사'; }, 2200);
  });
  update();
  contact.onChange = setSms;
}
{
  const pages = [...document.querySelectorAll('.dpage')];
  const route = () => {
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
  addEventListener('hashchange', route);
  route();
}
{
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('rvon');
    const groups = [
      ['.why h2, .why p', 0], ['.chips li', .1], ['.reason figure', 0], ['.reason > div', .15], ['.tiles-band h2', 0], ['.tile', .06], ['.mesh-band .head', 0], ['.mcard', .1], ['.mesh-foot', 0],
      ['.chead', 0], ['.track .case', .08], ['.chk .cgrid > div:first-child > h2, .chk .lead', 0],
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
    'd-mohair': '샷시 모헤어 교체', 'd-r-mohair': '샷시 모헤어 교체', 'd-draft': '외풍차단',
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
      form.reset();
    } catch (err) {
      show(`${err.message} 전화(${contact.phone})나 문자로 문의해 주세요.`, 'err');
    } finally {
      btn.disabled = false;
      btn.innerHTML = btnHTML;
    }
  });
}

// 시공 현장 슬라이더 화살표
{
  const track = document.querySelector('.track');
  const step = () => (track.firstElementChild?.getBoundingClientRect().width || 300) + 14;
  document.querySelector('.arrows .prev')?.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
  document.querySelector('.arrows .next')?.addEventListener('click', () => {
    const end = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
    track.scrollTo({ left: end ? 0 : track.scrollLeft + step(), behavior: 'smooth' });
  });
}

document.getElementById('year').textContent = new Date().getFullYear();
if (location.protocol.startsWith('http')) applySettings();
