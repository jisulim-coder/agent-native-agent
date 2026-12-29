'use strict';
// sw-feed.js — NOAA SWPC 공개 경보(alerts.json)를 읽어 이벤트 후보를 만든다.
// 결과는 바로 쓰지 않고 데이터 변경 제안(diff)으로 돌려준다 — 사람이 승인해야 이벤트 차트에 들어간다.
// 지자기 K 지수 경보는 18시간 안에 이어지면 폭풍 하나로 묶는다(K5=G1 … K9=G5).

const ALERTS_URL = 'https://services.swpc.noaa.gov/products/alerts.json';
const GAP_MS = 18 * 3600e3;

const iso = (s) => { const d = new Date(String(s).replace(' ', 'T') + (/Z$/.test(s) ? '' : 'Z')); return isNaN(d) ? '' : d.toISOString().replace(/\.\d{3}Z$/, 'Z'); };
const day = (t) => String(t).slice(0, 10);
const kst = (t) => new Date(new Date(t).getTime() + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ') + ' KST';
const line = (m, re) => { const x = String(m).match(re); return x ? x[1].trim() : ''; };

// 경보 한 건 → { kind, at, serial, … } (모르는 종류는 null)
function parseAlert(a) {
  const m = String(a.message || ''), at = iso(a.issue_datetime), serial = line(m, /Serial Number:\s*(\d+)/);
  if (!at || !serial) return null;
  let x;
  if ((x = m.match(/^ALERT: Geomagnetic K-index of (\d)/m))) return { kind: 'k', k: +x[1], at, serial, thr: line(m, /Threshold Reached:\s*(.+)/) || at };
  if (/^ALERT: Type II Radio Emission/m.test(m)) return { kind: 'type2', at, serial, begin: line(m, /Begin Time:\s*(.+)/), vel: line(m, /Estimated? Velocity:\s*(.+)/) };
  if ((x = m.match(/^ALERT: X-Ray Flux exceeded (M5|X\d*)/m))) return { kind: 'xray', at, serial, cls: x[1], begin: line(m, /Threshold Reached:\s*(.+)/) };
  if ((x = m.match(/^ALERT: Proton Event (\d+)MeV Integral Flux exceeded (\d+)pfu/m))) return { kind: 'proton', at, serial, mev: x[1], pfu: +x[2] };
  if (/^ALERT: Electron 2MeV Integral Flux exceeded 1,?000pfu/m.test(m)) return { kind: 'electron', at, serial };
  return null;
}

const PROTON_S = (pfu) => (pfu >= 1e5 ? 'S5' : pfu >= 1e4 ? 'S4' : pfu >= 1e3 ? 'S3' : pfu >= 100 ? 'S2' : 'S1');

// 경보 목록 → 새 이벤트·관측 기록(이미 있는 것은 sourceId로 건너뛴다)
function buildDiff(alerts, have, now = Date.now()) {
  const seen = new Set(have), add = [], parsed = alerts.map(parseAlert).filter(Boolean).sort((a, b) => a.at.localeCompare(b.at));
  const ev = (o) => ({ list: 'events', sample: false, source: 'NOAA SWPC', cause: '', ...o, day: day(o.startAt) });
  const ob = (o) => ({ list: 'observations', sample: false, source: 'NOAA SWPC', by: 'ana-data', ...o });
  // 지자기폭풍: K≥5 경보를 묶는다
  const ks = parsed.filter((p) => p.kind === 'k' && p.k >= 5), storms = [];
  for (const p of ks) { const s = storms[storms.length - 1]; if (s && new Date(p.at) - new Date(s[s.length - 1].at) <= GAP_MS) s.push(p); else storms.push([p]); }
  for (const s of storms) {
    const id = `ev-swpc-${s[0].serial}`; if (seen.has(id)) continue;
    const maxK = Math.max(...s.map((p) => p.k)), g = `G${maxK - 4}`, last = s[s.length - 1].at;
    add.push(ev({ id, title: `지자기폭풍 ${g} (Kp ${maxK})`, phenomenon: 'ph-storm', domains: ['dom-G'], startAt: s[0].at, endAt: last, scale: g,
      status: now - new Date(last) < 12 * 3600e3 ? 'ongoing' : 'ended', sourceId: s.map((p) => p.serial).join(','),
      summary: `NOAA SWPC K 지수 경보 ${s.length}건 (${kst(s[0].at)} ~ ${kst(last)}). 최대 K=${maxK}.` }));
    s.forEach((p, i) => add.push(ob({ id: `ob-swpc-${p.serial}`, title: `K 지수 ${p.k} 도달`, event: id, dataset: 'ds-swpc', at: p.at, value: `K=${p.k}`, sourceId: p.serial })));
  }
  for (const p of parsed) {
    const id = `ev-swpc-${p.serial}`; if (seen.has(id) || p.kind === 'k') continue;
    if (p.kind === 'type2') {
      add.push(ev({ id, title: `Type II 태양전파 방출${p.vel ? ` (${p.vel})` : ''}`, phenomenon: 'ph-radio', domains: ['dom-R'], startAt: p.at, scale: '', status: 'ended', sourceId: p.serial,
        summary: `시작 ${p.begin || p.at}` }));
      add.push(ob({ id: `ob-swpc-${p.serial}`, title: 'Type II 전파 방출 감지', event: id, dataset: 'ds-swpc', at: p.at, value: p.vel || '', sourceId: p.serial }));
    } else if (p.kind === 'xray') {
      const r = p.cls === 'M5' ? 'R2' : 'R3';
      add.push(ev({ id, title: `X선 플럭스 ${p.cls} 초과 · ${r}`, phenomenon: 'ph-flare', domains: ['dom-R'], startAt: p.at, scale: r, status: 'ended', sourceId: p.serial, summary: `기준 도달 ${p.begin || p.at}` }));
      add.push(ob({ id: `ob-swpc-${p.serial}`, title: `GOES X선 ${p.cls} 초과`, event: id, dataset: 'ds-goes-xray', at: p.at, value: p.cls, sourceId: p.serial }));
    } else if (p.kind === 'proton') {
      const s = PROTON_S(p.pfu);
      add.push(ev({ id, title: `양성자 이벤트 ${p.mev}MeV ${p.pfu}pfu 초과 · ${s}`, phenomenon: 'ph-sep', domains: ['dom-S'], startAt: p.at, scale: s, status: 'ended', sourceId: p.serial, summary: '' }));
      add.push(ob({ id: `ob-swpc-${p.serial}`, title: `GOES 양성자 ${p.mev}MeV ${p.pfu}pfu 초과`, event: id, dataset: 'ds-goes-proton', at: p.at, value: `${p.pfu} pfu`, sourceId: p.serial }));
    } else if (p.kind === 'electron') {
      add.push(ev({ id, title: '2MeV 전자 플럭스 1,000pfu 초과', phenomenon: 'ph-electron', domains: ['dom-S'], startAt: p.at, scale: '', status: 'ended', sourceId: p.serial,
        summary: '' }));
      add.push(ob({ id: `ob-swpc-${p.serial}`, title: 'GOES 2MeV 전자 1,000pfu 초과', event: id, dataset: 'ds-goes-proton', at: p.at, value: '>1,000 pfu', sourceId: p.serial }));
    }
  }
  return add;
}

async function scan(have, fetchImpl = fetch) {
  const r = await fetchImpl(ALERTS_URL, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`SWPC ${r.status}`);
  return buildDiff(await r.json(), have);
}


// NOAA SWPC 최근 30일 지자기 지수(DGD) — 전 지구 Kp와 중위도(Fredericksburg)·고위도(College) 관측소 K 지수
const DGD_URL = 'https://services.swpc.noaa.gov/text/daily-geomagnetic-indices.txt';
function parseDgd(txt) {
  const days = [];
  for (const ln of String(txt).split('\n')) {
    if (!/^\d{4} \d{2} \d{2}\s/.test(ln)) continue;
    // 공백으로 나눈다 — 값이 없으면 '-1'이 앞 숫자에 붙어 나온다(예: '2 3-1-1')
    const t = ln.replace(/(\d)-/g, '$1 -').trim().split(/\s+/).map(Number); if (t.length < 30) continue;
    const nz = (a) => a.map((v) => (v < 0 ? null : v)), m = t.slice(0, 3).map((v) => String(v).padStart(2, '0'));
    const fredA = t[3], fred = nz(t.slice(4, 12)), colA = t[12], col = nz(t.slice(13, 21)), pA = t[21], kp = nz(t.slice(22, 30));
    days.push({ date: `${m[0]}-${m[1]}-${m[2]}`, mid: { a: fredA, k: fred }, high: { a: colA, k: col }, planetary: { a: pA, k: kp } });
  }
  return days;
}
let dgdCache = { at: 0, data: null };
async function kpDays(fetchImpl = fetch) {
  if (dgdCache.data && Date.now() - dgdCache.at < 30 * 60e3) return dgdCache.data;
  const r = await fetchImpl(DGD_URL, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`SWPC ${r.status}`);
  dgdCache = { at: Date.now(), data: { source: DGD_URL, fetchedAt: new Date().toISOString(), days: parseDgd(await r.text()) } };
  return dgdCache.data;
}


// 오늘의 지자기 경고·예상·도달(WARNING · WATCH · ALERT) — 예보 초안의 G 근거. 취소된 경고는 뺀다.
const MON = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
const swpcTime = (t) => { const m = /(\d{4}) (\w{3}) (\d{1,2}) (\d{2})(\d{2}) UTC/.exec(t || ''); return m ? `${m[1]}-${String(MON[m[2]]).padStart(2, '0')}-${m[3].padStart(2, '0')}T${m[4]}:${m[5]}:00Z` : ''; };
function geoOutlook(alerts, now = Date.now()) {
  const day = new Date(now).toISOString().slice(0, 10), mon = new Date(now).toUTCString().slice(8, 11), dd = new Date(now).getUTCDate();
  const cancelled = new Set(alerts.map((a) => line(a.message, /Cancel Serial Number:\s*(\d+)/)).filter(Boolean));
  const items = [];
  for (const a of alerts) {
    const m = String(a.message || ''), at = iso(a.issue_datetime), serial = line(m, /Serial Number:\s*(\d+)/);
    if (!at || cancelled.has(serial) || now - new Date(at) > 36 * 3600e3) continue;
    let x;
    if ((x = m.match(/^(EXTENDED )?WARNING: Geomagnetic K-index of (\d) (?:or greater )?expected/m))) {
      const to = swpcTime(line(m, /(?:Now )?Valid (?:To|Until):\s*(.+)/));
      if (to && new Date(to) < now) continue;   // 유효시간이 지난 경고는 판단에 쓰지 않는다
      items.push({ kind: 'warning', k: +x[2], g: Math.max(0, +x[2] - 4), at, serial, from: swpcTime(line(m, /Valid From:\s*(.+)/)), to, text: `${x[1] ? '연장 ' : ''}경고: K ${x[2]} 예상${to ? ` (~${to.slice(11, 16)} UTC)` : ''}` });
    } else if (/^WATCH: Geomagnetic Storm Category/m.test(m)) {
      const t = new RegExp(`${mon} ${String(dd).padStart(2, '0')}:\\s*(G\\d|None)`).exec(m) || new RegExp(`${mon} ${dd}:\\s*(G\\d|None)`).exec(m);
      if (t && t[1] !== 'None') items.push({ kind: 'watch', g: +t[1].slice(1), k: +t[1].slice(1) + 4, at, serial, text: `예상(WATCH): 오늘 ${t[1]}` });
    } else if ((x = m.match(/^ALERT: Geomagnetic K-index of (\d)/m)) && at.slice(0, 10) === day) {
      items.push({ kind: 'alert', k: +x[1], g: Math.max(0, +x[1] - 4), at, serial, text: `도달: K ${x[1]} (${at.slice(11, 16)} UTC)` });
    }
  }
  items.sort((a, b) => b.at.localeCompare(a.at));
  const exp = items.filter((i) => i.kind !== 'alert');
  return { day, items, maxExpectedK: exp.length ? Math.max(...exp.map((i) => i.k)) : null, maxReachedK: Math.max(0, ...items.filter((i) => i.kind === 'alert').map((i) => i.k)) || null };
}

// ---- SWPC 지자기 예보(예상·경고) → 예보 · 실제 Kp로 채점 · 폭풍 검증 · Type II 후속 ----
const rk = (k) => Math.round(k);   // Kp 5.67(6-) → 6 — NOAA 등급과 같게
// 3시간 Kp 구간: [{t0, t1, kp}]
function kpBins(dgd) {
  const out = [];
  for (const d of (dgd && dgd.days) || []) d.planetary.k.forEach((kp, i) => { if (kp == null) return; const t0 = Date.parse(`${d.date}T00:00:00Z`) + i * 3 * 3600e3; out.push({ t0, t1: t0 + 3 * 3600e3, kp }); });
  return out;
}
const covered = (bins, a, b) => bins.length && bins[0].t0 <= a && bins[bins.length - 1].t1 >= b;
function swpcForecasts(alerts) {
  const out = [], cancelled = new Set(alerts.map((a) => line(a.message, /Cancel Serial Number:\s*(\d+)/)).filter(Boolean));
  for (const a of alerts) {
    const m = String(a.message || ''), at = iso(a.issue_datetime), serial = line(m, /Serial Number:\s*(\d+)/); if (!at || !serial) continue;
    const base = { list: 'forecasts', kind: 'forecast', domain: 'dom-G', audience: '', event: '', basis: [], by: '', source: 'NOAA SWPC', sourceId: serial, at, status: cancelled.has(serial) ? 'cancelled' : 'approved' };
    let x;
    if (/^WATCH: Geomagnetic Storm Category/m.test(m)) {
      const yr = at.slice(0, 4), re = /(\w{3}) (\d{1,2}):\s*(G\d|None)/g; let d;
      while ((d = re.exec(m))) { if (d[3] === 'None' || !MON[d[1]]) continue;
        const day = `${yr}-${String(MON[d[1]]).padStart(2, '0')}-${d[2].padStart(2, '0')}`, g = +d[3].slice(1);
        out.push({ ...base, id: `fc-swpc-${serial}-${day.slice(5).replace('-', '')}`, title: `SWPC 예상: ${+day.slice(5, 7)}/${+day.slice(8)} ${d[3]}`, level: d[3], day, windowStart: `${day}T00:00:00Z`, windowEnd: `${day}T23:59:59Z`, targetK: g + 4, text: `NOAA SWPC WATCH — ${day} 최고 ${d[3]} 예상` }); }
    } else if ((x = m.match(/^(EXTENDED )?WARNING: Geomagnetic K-index of (\d) (?:or greater )?expected/m)) && +x[2] >= 5) {
      const from = swpcTime(line(m, /Valid From:\s*(.+)/)) || at, to = swpcTime(line(m, /(?:Now )?Valid (?:To|Until):\s*(.+)/)); if (!to) continue;
      out.push({ ...base, id: `fc-swpc-${serial}`, title: `SWPC ${x[1] ? '연장 ' : ''}경고: K ${x[2]} 예상 (G${+x[2] - 4})`, level: `G${+x[2] - 4}`, day: from.slice(0, 10), windowStart: from, windowEnd: to, targetK: +x[2], text: `NOAA SWPC WARNING — ${from.slice(5, 16).replace('T', ' ')} ~ ${to.slice(5, 16).replace('T', ' ')} UTC, K ${x[2]} 이상 예상` });
    }
  }
  // 연장 경고는 같은 번호로 다시 나온다 — 가장 마지막 판만 남긴다
  const last = new Map(); for (const f of out) { const p = last.get(f.id); if (!p || p.at < f.at) last.set(f.id, f); }
  return [...last.values()];
}
// 창이 지난 예보를 Kp로 채점(취소된 것은 건너뜀). 이미 검증이 있으면 건너뜀. 이미 진행 중일 때 낸 경고의 리드타임은 0
function verifyForecasts(forecasts, bins, have, now = Date.now()) {
  const out = [];
  for (const f of forecasts) {
    if (f.status === 'cancelled' || !f.targetK || !f.windowEnd || have.has(`vf-${f.id}`)) continue;
    const a = Date.parse(f.windowStart), b = Date.parse(f.windowEnd); if (!(b < now) || !covered(bins, a, b)) continue;
    const inw = bins.filter((x) => x.t1 > a && x.t0 < b), mx = Math.max(...inw.map((x) => x.kp)), hit = rk(mx) >= f.targetK, first = inw.find((x) => rk(x.kp) >= f.targetK && x.t1 > Date.parse(f.at));
    out.push({ list: 'verifications', id: `vf-${f.id}`, title: `${f.title} → ${hit ? '적중' : '오경보'} (실제 Kp 최대 ${mx})`, event: '', forecast: f.id, outcome: hit ? 'hit' : 'falseAlarm', observedK: mx,
      leadHours: hit && first ? Math.max(0, Math.round((first.t0 - Date.parse(f.at)) / 36e5)) : null, at: new Date(now).toISOString().replace(/\.\d{3}Z$/, 'Z'), by: 'ana-verify', source: 'NOAA SWPC 일별 지자기 지수', note: '' });
  }
  return out;
}
// 끝난 폭풍마다: 시작 전에 나온 예보(센터·SWPC)가 있었나 — 있으면 적중(리드타임), 없으면 놓침
function verifyStorms(events, forecasts, have) {
  const out = [];
  for (const e of events) {
    if (e.sample || e.phenomenon !== 'ph-storm' || e.status === 'ongoing' || have.has(`vf-ev-${e.id}`)) continue;
    const t = Date.parse(e.startAt), g = +(String(e.scale).slice(1)) || 1;
    const prior = forecasts.filter((f) => f.status !== 'cancelled' && f.domain === 'dom-G' && Date.parse(f.at) <= t && f.windowEnd && Date.parse(f.windowEnd) >= t - 6 * 3600e3 && Date.parse(f.windowStart || f.at) <= Date.parse(e.endAt || e.startAt))
      .sort((x, y) => Date.parse(x.at) - Date.parse(y.at));
    const f = prior[0], ok = f && (f.targetK || 5) - 4 >= 1;
    out.push({ list: 'verifications', id: `vf-ev-${e.id}`, event: e.id, forecast: f ? f.id : '', outcome: ok ? 'hit' : 'miss', observedK: null, leadHours: ok ? Math.round((t - Date.parse(f.at)) / 36e5) : null,
      title: ok ? `${e.title}: ${Math.round((t - Date.parse(f.at)) / 36e5)}시간 전 예보 있음 (${f.title}${(f.targetK - 4) < g ? `, 예상 G${f.targetK - 4} < 실제 G${g}` : ''})` : `${e.title}: 시작 전 예보 없음 — 놓침`,
      at: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'), by: 'ana-verify', source: f ? f.source || '센터' : '', note: ok && (f.targetK - 4) < g ? '등급을 낮게 예상함' : '' });
  }
  return out;
}
// Type II: 속도로 1AU 도달 창(±12시간)을 잡고 그 창의 실제 Kp 최대를 붙인다
function radioFollowups(events, bins, have, now = Date.now()) {
  const out = [];
  for (const e of events) {
    if (e.sample || e.phenomenon !== 'ph-radio' || have.has(`ob-follow-${e.id}`)) continue;
    const v = +((/(\d{3,4})\s*km\/s/.exec(e.title) || [])[1]); if (!v) continue;
    const h = 1.496e8 / v / 3600, mid = Date.parse(e.startAt) + h * 3600e3, a = mid - 12 * 3600e3, b = mid + 12 * 3600e3;
    if (b > now || !covered(bins, a, b)) continue;
    const mx = Math.max(...bins.filter((x) => x.t1 > a && x.t0 < b).map((x) => x.kp)), storm = rk(mx) >= 5;
    out.push({ list: 'observations', id: `ob-follow-${e.id}`, title: `도달 창 지자기 반응: Kp 최대 ${mx} — ${storm ? `폭풍(G${rk(mx) - 4})` : '폭풍 없음'}`, event: e.id, dataset: 'ds-swpc',
      at: new Date(mid).toISOString().replace(/\.\d{3}Z$/, 'Z'), value: `${v} km/s → 약 ${Math.round(h)}시간 뒤 ±12시간`, by: 'ana-verify', source: 'NOAA SWPC 일별 지자기 지수', sourceId: '' });
  }
  return out;
}

let alertCache = { at: 0, data: null };
async function alertsJson(fetchImpl = fetch) {
  if (alertCache.data && Date.now() - alertCache.at < 10 * 60e3) return alertCache.data;
  const r = await fetchImpl(ALERTS_URL, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`SWPC ${r.status}`);
  alertCache = { at: Date.now(), data: await r.json() }; return alertCache.data;
}

module.exports = { scan, buildDiff, parseAlert, ALERTS_URL, kpDays, parseDgd, geoOutlook, alertsJson, swpcForecasts, verifyForecasts, verifyStorms, radioFollowups, kpBins };
