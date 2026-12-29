// 우주환경센터 공통 온톨로지 플랫폼 — 전체 시스템 구조 그림(PNG·SVG)을 만든다.
// 쓰는 법: NODE_PATH=<@resvg/resvg-js가 있는 node_modules> node arch-diagram.js <출력.png> <NanumGothic 폰트 폴더>
const fs = require('fs'), path = require('path');
const { Resvg } = require('@resvg/resvg-js');
const F = 'NanumGothic';
const C = { blueF: '#dae8fc', blueS: '#6c8ebf', greenF: '#d5e8d4', greenS: '#82b366', grayF: '#eeeeee', grayS: '#666666', keyF: '#c3d7f2', keyS: '#3d6aa8', ink: '#222' };
const o = [];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const txt = (x, y, s, sz = 18, w = 400, a = 'middle', fill = C.ink) => o.push(`<text x="${x}" y="${y}" font-family="${F}" font-size="${sz}" font-weight="${w}" text-anchor="${a}" fill="${fill}">${esc(s)}</text>`);
// 동그라미 번호는 도형으로 그린다(⑯부터는 폰트에 글리프가 없다)
function num(cx, cy, n, r = 11) { o.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff" stroke="${C.ink}" stroke-width="1.4"/>`); txt(cx, cy + r * 0.42, n, r * 1.15, 700); }
function title(cx, y, n, s, sz = 21) {
  const w = s.length * sz * 0.93 + (n ? 30 : 0), x0 = cx - w / 2;
  if (n) { num(x0 + 11, y - sz * 0.36, n, 11); txt(x0 + 30, y, s, sz, 700, 'start'); } else txt(cx, y, s, sz, 700);
}
const pal = (k) => (k === 'green' ? [C.greenF, C.greenS] : k === 'gray' ? [C.grayF, C.grayS] : k === 'key' ? [C.keyF, C.keyS] : [C.blueF, C.blueS]);
function box(x, y, w, h, kind, n, t, subs = [], opt = {}) {
  const [f, s] = pal(kind);
  o.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" stroke="${s}" stroke-width="${opt.sw || 2}" ${opt.dash ? 'stroke-dasharray="8 5"' : ''}/>`);
  const lines = (t ? 1 : 0) + subs.length, lh = opt.lh || 27, cy = y + h / 2 - ((lines - 1) * lh) / 2 + 7;
  let k = 0; if (t) { title(x + w / 2, cy, n, t, opt.tsz || 21); k++; }
  subs.forEach((sl, i) => txt(x + w / 2, cy + (k + i) * lh, sl, opt.ssz || 18));
}
function doc(x, y, w, h, n, t, sub) {
  for (const d of [10, 5]) o.push(`<rect x="${x + d}" y="${y - d}" width="${w}" height="${h}" fill="${C.greenF}" stroke="${C.greenS}" stroke-width="1.6"/>`);
  o.push(`<path d="M${x},${y} h${w} v${h - 14} q${-w / 4},-22 ${-w / 2},0 t${-w / 2},0 z" fill="${C.greenF}" stroke="${C.greenS}" stroke-width="2"/>`);
  title(x + w / 2, y + h / 2 - 8, n, t); txt(x + w / 2, y + h / 2 + 20, sub, 18);
}
function cyl(x, y, w, h, n, t, subs) {
  const ry = 16;
  o.push(`<path d="M${x},${y + ry} a${w / 2},${ry} 0 0 1 ${w},0 v${h - 2 * ry} a${w / 2},${ry} 0 0 1 ${-w},0 z" fill="${C.grayF}" stroke="${C.grayS}" stroke-width="2"/>`);
  o.push(`<path d="M${x},${y + ry} a${w / 2},${ry} 0 0 0 ${w},0" fill="none" stroke="${C.grayS}" stroke-width="2"/>`);
  const cy = y + h / 2 - (subs.length * 26) / 2 + 12;
  if (t) title(x + w / 2, cy, n, t, 19); subs.forEach((s, i) => txt(x + w / 2, cy + 28 + i * 25, s, 16.5));
}
function group(x, y, w, h, label, sub, n) {
  o.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="26" fill="none" stroke="#333" stroke-width="2" stroke-dasharray="3 6" stroke-linecap="round"/>`);
  if (label) title(x + w / 2, y + 36, n, label, 22);
  if (sub) txt(x + w / 2, y + 62, sub, 15.5, 400, 'middle', '#555');
}
function arrow(pts, dashed, lab, lx, ly, la = 'start') {
  o.push(`<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#111" stroke-width="2.2" ${dashed ? 'stroke-dasharray="9 6"' : ''} marker-end="url(#ah)"/>`);
  if (!lab) return;
  const [n, s] = lab, tw = s.length * 15.6 + 30, x0 = la === 'end' ? lx - tw : lx;
  o.push(`<rect x="${x0 - 3}" y="${ly - 16}" width="${tw + 6}" height="24" fill="#fff"/>`); num(x0 + 10, ly - 5, n, 10); txt(x0 + 25, ly + 1, s, 16.5, 700, 'start');
}

const W = 2000, H = 1960;
o.push(`<rect width="${W}" height="${H}" fill="#fff"/>`);
o.push(`<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#111"/></marker></defs>`);
o.push(`<rect x="50" y="150" width="1900" height="1780" fill="none" stroke="#111" stroke-width="2.5" stroke-dasharray="14 8"/>`);
txt(85, 222, '우주환경센터', 34, 400, 'start'); txt(85, 266, '공통 온톨로지 플랫폼', 34, 400, 'start'); txt(85, 310, '전체 시스템 구조 v0.3', 34, 400, 'start');
txt(87, 346, '폐쇄망(내부망) 전제', 18, 400, 'start', '#555');
// ① 사용자
box(740, 20, 460, 96, 'green', '1', '사용자(센터 구성원)', ['예보관측팀 · 연구협력팀 · 데이터담당 · 관리자']);
// 화면 계층 — 아래 계층을 꺼내 쓰는 쪽(화면이 바뀌어도 구조는 그대로)
group(450, 172, 1470, 222, '화면 계층');
box(590, 230, 470, 112, 'blue', '2', '화면(UI/UX)', ['현황 · 이벤트 · 예보 · 수요자 서비스 · 대화', '직무별 역할 · 직계별 열람 범위'], { lh: 25 });
doc(1470, 236, 330, 110, '15', '예보 · 경보 · 인사이트(초안)', '근거 첨부 · 사람 승인');
// 에이전트 계층
group(450, 440, 940, 460, '에이전트 계층 · 승인 워크플로');
box(492, 500, 850, 80, 'blue', '3', '오케스트레이터(Core Orchestrator)', ['기관 업무 하네스 · 승인 게이트(HITL) · 모델 교체 가능 계층'], { lh: 25 });
[['예보 ANA', '근거 정리 · 예보문 초안'], ['데이터 ANA', '자동 QC · 자산화'], ['검증 ANA', '적중 · 리드타임 추적'], ['인사이트 ANA', '이벤트 간 연관 탐색']].forEach(([t, sub], i) =>
  box(492 + i * 216, 598, 202, 84, 'blue', i === 0 ? '4' : '', t, [sub], { tsz: 18, ssz: 15, lh: 24 }));
txt(1352, 646, '업무', 15, 700, 'start', '#555');
[['태양', 'R'], ['태양권', 'G'], ['방사선', 'S'], ['전리권', 'I'], ['지자기', 'G']].forEach(([t, d], i) =>
  box(492 + i * 172, 700, 160, 84, 'blue', i === 0 ? '5' : '', `${t} ANA`, [`${d} 분야 상시 감시`], { tsz: 18, ssz: 15, lh: 24, dash: false }));
txt(1352, 748, '분야', 15, 700, 'start', '#555');
box(492, 802, 850, 72, 'green', '6', '협의 게시판', ['분야 ANA끼리 묻고 답함 · 깨움: 새 이벤트 · 매일 08:30 협의 · 호출'], { tsz: 19, ssz: 15.5, lh: 24 });
// 공통 온톨로지(중심)
group(450, 940, 940, 276, '공통 온톨로지 · 지식그래프 (중심)');
box(492, 996, 850, 86, 'key', '7', '공통 온톨로지(OWL 2 · SHACL)', ['R·S·G·I → 현상 → 이벤트 → 관측 · 모델 결과 · 예보 · 검증 · 인사이트 · 수요자'], { sw: 2.6, lh: 28 });
box(492, 1100, 276, 88, 'blue', '8', '이벤트 차트 그래프', ['이벤트마다 모든 기록이 모임'], { tsz: 19, ssz: 15.5 });
box(780, 1100, 274, 88, 'blue', '9', '근거 추적(PROV-O)', ['어느 데이터 · 모델의 판단인지'], { tsz: 19, ssz: 15.5 });
box(1066, 1100, 276, 88, 'blue', '', '지식 질의 API', ['그래프 추적 · 분야별 맥락'], { tsz: 19, ssz: 15.5 });
// 데이터 계층
group(80, 440, 330, 790, '데이터 계층');
cyl(112, 494, 266, 262, '10', '관측 데이터 저장소', ['240여 종 · 고빈도', '전리층 60년치 등', '과거 · 미사용 자료', '원본 보존']);
box(110, 808, 270, 104, 'blue', '11', '수집 · 자동 QC', ['공통 스키마', '메타데이터(DCAT)'], { tsz: 19, ssz: 16, lh: 24 });
box(110, 956, 270, 156, 'green', '12', '공개 자료 수집기', ['NOAA SWPC 경보 · Kp', 'SDO · EPIC 이미지', '30분 주기 · 단방향', '→ 승인 제안으로 반영'], { tsz: 19, ssz: 15.5, lh: 24 });
// 모델 · 도구
group(450, 1270, 940, 300, '모델 · 도구(표준 툴 인터페이스 MCP)', '기존 모델을 대체하지 않고 툴로 등록 · 성능이 부족하면 재개발', '13');
[['R 태양전파', 'ASSA · R 통계', '태양전파폭발(계획)'], ['S 태양입자', '운영 모델 없음', '(개발 대상)'], ['G 지자기', 'Enlil', '[통합] Bz(계획)'], ['I 전리권', 'KIDA · KIPM', '보완 모델 필요']].forEach(([t, a, b], i) =>
  box(492 + i * 216, 1352, 202, 112, 'blue', '', t, [a, b], { tsz: 19, ssz: 15.5, lh: 25, dash: i === 1 }));
box(492, 1482, 850, 58, 'green', '', '모델 레지스트리 API — 버전 · 성능 · 구동환경 · 불확실성(신뢰구간)', [], { tsz: 18 });
// LLM · 검증
box(1470, 930, 410, 148, 'blue', '14', '온프레미스 LLM', ['종합 서술 초안 · 근거 인용 강제', '교체 가능(추상화 계층)'], { lh: 27 });
group(1465, 1150, 420, 420, '검증 · R2O 테스트베드');
box(1505, 1205, 340, 92, 'blue', '', '예보 검증 루프', ['창이 지나면 실측으로 자동 채점', '적중 · 오경보 · 놓침 · 리드타임'], { tsz: 19, ssz: 15, lh: 23 });
box(1505, 1312, 340, 80, 'blue', '', '성적표 · 채택 기준', ['모델 · 예보관 · 대외 예보(SWPC)'], { tsz: 19, ssz: 15 });
cyl(1580, 1405, 190, 150, '', '검증 자료', ['감시위성(계획)', '궤도 자료(TLE · GPS)']);
box(450, 1612, 1435, 58, 'gray', '', '인프라: 온프레미스 GPU · 내부망/외부망 단방향 반입 · 감사 로그 · 형상관리', [], { tsz: 18 });
// 흐름
arrow([[880, 116], [880, 230]], false, ['16', '요청 · 질의'], 893, 186);
arrow([[660, 342], [660, 500]], false, ['17', '요청 전달'], 673, 420);
arrow([[700, 996], [700, 874]], true, ['18', '업무 인지 · 정보 조회'], 712, 920);
arrow([[1130, 874], [1130, 996]], false, ['19', '기록(승인 제안)'], 1143, 920);
arrow([[600, 1216], [600, 1352]], false, ['20', '툴 호출(온톨로지가 모델을 찾아 줌)'], 612, 1246);
arrow([[245, 1230], [245, 1408], [492, 1408]], false, ['21', '입력 데이터'], 258, 1330);
arrow([[245, 756], [245, 808]], false);
arrow([[380, 1040], [492, 1040]], true, ['22', '제안'], 388, 1024);
arrow([[380, 860], [436, 860], [436, 1066], [492, 1066]], true, null);
arrow([[380, 990], [416, 990], [416, 742], [492, 742]], true, ['23', '깨움'], 384, 720);
arrow([[1342, 1408], [1452, 1408], [1452, 1272], [1505, 1272]], false, ['24', '모델 결과'], 1352, 1440);
arrow([[1505, 1230], [1415, 1230], [1415, 1144], [1342, 1144]], false, ['25', '검증 결과 축적'], 1236, 1246);
arrow([[1342, 540], [1675, 540], [1675, 930]], true, ['26', '초안 요청'], 1688, 700);
arrow([[1880, 1004], [1906, 1004], [1906, 290], [1810, 290]], false, ['27', '초안 생성'], 1896, 640, 'end');
arrow([[1640, 226], [1640, 68], [1200, 68]], false, ['28', '초안 전달'], 1340, 54);
arrow([[1010, 342], [1010, 412], [1440, 412], [1440, 1040], [1342, 1040]], false, ['29', '승인 · 최종 등록'], 1190, 424);
txt(1885, 1712, '화면은 맨 위 계층에서 아래를 꺼내 쓸 뿐 — 화면이 바뀌어도 아래 구조는 그대로예요.', 16, 400, 'end', '#555');
// 범례
txt(95, 1710, '범례', 20, 700, 'start');
[['blue', '처리 구성요소'], ['key', '공통 온톨로지(중심)'], ['green', '연계 · 외부 · 산출물 · 협의'], ['gray', '저장소 · 인프라']].forEach(([k, l], i) => {
  const [f, s2] = pal(k);
  o.push(`<rect x="95" y="${1728 + i * 32}" width="40" height="22" fill="${f}" stroke="${s2}" stroke-width="2"/>`); txt(150, 1746 + i * 32, l, 17, 400, 'start');
});
o.push(`<line x1="95" y1="1876" x2="135" y2="1876" stroke="#111" stroke-width="2.2"/>`); txt(150, 1882, '요청 · 데이터', 17, 400, 'start');
o.push(`<line x1="300" y1="1876" x2="340" y2="1876" stroke="#111" stroke-width="2.2" stroke-dasharray="9 6"/>`); txt(353, 1882, '지식 · 참조 · 깨움', 17, 400, 'start');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${o.join('')}</svg>`;
const out = process.argv[2], fd = process.argv[3];
const r = new Resvg(svg, { fitTo: { mode: 'width', value: 2920 }, font: { fontFiles: [path.join(fd, 'NanumGothic-Regular.ttf'), path.join(fd, 'NanumGothic-Bold.ttf')], loadSystemFonts: false, defaultFontFamily: F } });
fs.writeFileSync(out, r.render().asPng());
fs.writeFileSync(out.replace(/\.png$/, '.svg'), svg);
console.log('wrote', out);
