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
  const w = [...s].reduce((a, ch) => a + (/[ -~]/.test(ch) ? 0.56 : 0.93), 0) * sz + (n ? 30 : 0), x0 = cx - w / 2;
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
function group(x, y, w, h, label, sub, n, opt = {}) {
  o.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${opt.rx ?? 26}" fill="${opt.fill || 'none'}" stroke="${opt.stroke || '#333'}" stroke-width="${opt.sw || 2}" stroke-dasharray="3 6" stroke-linecap="round"/>`);
  if (label && opt.left) txt(x + 22, y + (opt.ly || 30), label, opt.lsz || 22, 700, 'start', opt.lfill || C.ink);
  else if (label) title(x + w / 2, y + 34, n, label, opt.lsz || 22);
  if (sub) txt(x + w / 2, y + 60, sub, 15.5, 400, 'middle', '#555');
}
// 화살표 옆 글: 번호 + 한두 줄(가운데 정렬)
function lab(x, y, n, s, s2) {
  const tw = s.length * 14 + (n ? 26 : 0), x0 = x - tw / 2;
  o.push(`<rect x="${x0 - 4}" y="${y - 16}" width="${tw + 8}" height="${s2 ? 46 : 24}" fill="#fff"/>`);
  if (n) num(x0 + 10, y - 5, n, 10); txt(x0 + (n ? 25 : 0), y + 1, s, 15.5, 700, 'start');
  if (s2) txt(x, y + 22, s2, 15, 700);
}
function arrow(pts, dashed, lab, lx, ly, la = 'start', both = false) {
  o.push(`<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#111" stroke-width="2.2" ${dashed ? 'stroke-dasharray="9 6"' : ''} marker-end="url(#${both ? 'ah2' : 'ah'})" ${both ? 'marker-start="url(#ah2)"' : ''}/>`);
  if (!lab) return;
  const [n, s] = lab, tw = s.length * 15.6 + 30, x0 = la === 'end' ? lx - tw : lx;
  o.push(`<rect x="${x0 - 3}" y="${ly - 16}" width="${tw + 6}" height="24" fill="#fff"/>`); num(x0 + 10, ly - 5, n, 10); txt(x0 + 25, ly + 1, s, 16.5, 700, 'start');
}

const W = 2000, H = 1600;
o.push(`<rect width="${W}" height="${H}" fill="#fff"/>`);
o.push(`<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#111"/></marker><marker id="ah2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#111"/></marker></defs>`);
o.push(`<rect x="30" y="140" width="1930" height="1440" fill="none" stroke="#111" stroke-width="2.5" stroke-dasharray="14 8"/>`);
txt(60, 52, '우주환경센터 공통 온톨로지 플랫폼', 32, 400, 'start'); txt(60, 94, '전체 시스템 구조 v0.5', 32, 400, 'start');
txt(62, 124, '폐쇄망(내부망) 전제 · 에이전트 간 호출(A2A) 구조', 16, 400, 'start', '#555');
// ① 사용자
box(770, 20, 458, 90, 'green', '1', '사용자(센터 구성원)', ['예보관측팀 · 연구협력팀 · 데이터담당 · 관리자'], { tsz: 20, ssz: 16, lh: 26 });
// 화면 계층 — 아래 계층을 꺼내 쓰는 쪽(화면이 바뀌어도 구조는 그대로)
group(70, 162, 1858, 215, '화면 계층');
box(305, 218, 812, 120, 'blue', '2', '화면(UI/UX)', ['현황 · 이벤트 · 예보 · 수요자 서비스 · 대화', '에이전트 활동 로그 열람 · 직무별 역할 · 직계별 열람 범위'], { tsz: 20, ssz: 16, lh: 25 });
doc(1482, 232, 340, 102, '14', '예보 · 경보 · 인사이트(초안)', '근거 첨부 · 사람 승인');
// 데이터 계층 — 공통 온톨로지(의미 계층)가 원천 데이터 위에 놓인다
group(70, 428, 438, 840, '데이터 계층', '', '', { left: true, ly: 28 });
group(84, 463, 410, 400, '공통 온톨로지 · 지식그래프 (의미 계층 · 중심)', '', '', { left: true, ly: 24, lsz: 15, lfill: '#3d6aa8', fill: '#eef4fc', stroke: C.blueS, rx: 10, sw: 1.6 });
box(95, 499, 388, 88, 'key', '6', '공통 온톨로지(OWL 2 · SHACL)', ['R·S·G·I → 현상 → 이벤트 → 관측 · 모델 결과', '예보 · 검증 · 인사이트 · 수요자'], { sw: 2.6, tsz: 19, ssz: 14.5, lh: 23 });
box(95, 600, 388, 76, 'blue', '7', '이벤트 차트 그래프', ['이벤트마다 모든 기록이 모임'], { tsz: 19, ssz: 15.5, lh: 26 });
box(95, 688, 388, 76, 'blue', '8', '근거 추적(PROV-O)', ['어느 데이터 · 모델의 판단인지'], { tsz: 19, ssz: 15.5, lh: 26 });
box(95, 775, 388, 76, 'blue', '', '지식 질의 API', ['그래프 추적 · 분야별 맥락'], { tsz: 19, ssz: 15.5, lh: 26 });
group(84, 925, 410, 330, '원천 데이터', '', '', { left: true, ly: 24, lsz: 15, rx: 10, sw: 1.6 });
box(95, 962, 188, 126, 'blue', '10', '수집 · 자동 QC', ['공통 스키마', '메타데이터(DCAT)'], { tsz: 18, ssz: 14.5, lh: 24 });
box(295, 962, 188, 126, 'green', '11', '공개 자료 수집기', ['NOAA SWPC 경보 · Kp', 'SDO · EPIC 이미지', '30분 주기 · 단방향', '→ 승인 제안으로 반영'], { tsz: 17, ssz: 13.5, lh: 21 });
cyl(95, 1122, 388, 126, '9', '관측 데이터 저장소', ['240여 종 · 고빈도 · 원본 보존', '전리층 60년치 등 과거 · 미사용 자료']);
// 에이전트 계층 — 오케스트레이터가 업무 · 분야 에이전트를 각각 A2A로 부른다
group(620, 428, 1308, 456, '에이전트 계층 (A2A) · 승인 워크플로');
box(650, 475, 1248, 78, 'blue', '3', '오케스트레이터(Core Orchestrator)', ['요청 분해 · 에이전트 호출(A2A) · 결과 종합 · 승인 게이트(HITL) · 일정(매일 08:30) · 에이전트 로그 수집'], { tsz: 20, ssz: 15.5, lh: 27 });
o.push(`<polyline points="710,553 710,726 1714,726" fill="none" stroke="#111" stroke-width="2.2"/><line x1="710" y1="593" x2="1688" y2="593" stroke="#111" stroke-width="2.2"/>`);
lab(1010, 581, '17', 'A2A 호출 · 응답 — 오케스트레이터가 각 에이전트를 개별 호출');
[['예보 Agent', '근거 정리 · 예보문 초안'], ['데이터 Agent', '자동 QC · 자산화'], ['검증 Agent', '평가셋 대조 · 리드타임 추적'], ['인사이트 Agent', '이벤트 간 연관 탐색']].forEach(([t, sub], i) => {
  const x = 735 + i * 274; box(x, 620, 260, 80, 'blue', i === 0 ? '4' : '', t, [sub], { tsz: 18, ssz: 14.5, lh: 25 });
  arrow([[x + 130, 597], [x + 130, 618]], false, null, 0, 0, 'start', true);
});
txt(1832, 650, '업무', 14, 700, 'start', '#555'); txt(1832, 669, '에이전트', 14, 700, 'start', '#555');
[['태양', 'R'], ['태양권', 'G'], ['방사선', 'S'], ['전리권', 'I'], ['지자기', 'G']].forEach(([t, d], i) => {
  const x = 735 + i * 219.5; box(x, 757, 205, 78, 'blue', i === 0 ? '5' : '', `${t} Agent`, [`${d} 분야 상시 감시`], { tsz: 18, ssz: 14.5, lh: 25 });
  arrow([[x + 102, 730], [x + 102, 755]], false, null, 0, 0, 'start', true);
});
txt(1832, 788, '분야', 14, 700, 'start', '#555'); txt(1832, 807, '에이전트', 14, 700, 'start', '#555');
txt(735, 864, '각 에이전트 = 공용 LLM 모델 + 역할 지침 + 툴 · 호출 · 응답 기록은 오케스트레이터가 로그로 수집, 화면에서 열람 (별도 협의 게시판 없음)', 14.5, 400, 'start', '#444');
// 모델 · 도구
group(620, 938, 882, 330, '모델 · 도구 (표준 툴 인터페이스 MCP 2.0)', '기존 모델을 대체하지 않고 툴로 등록 · 성능이 부족하면 재개발', '12');
txt(645, 1016, '추론 엔진', 13.5, 400, 'start', '#444'); txt(814, 1016, '예측 모델 (MCP 툴)', 13.5, 400, 'start', '#444');
o.push(`<line x1="806" y1="1004" x2="806" y2="1162" stroke="#999" stroke-width="1.4" stroke-dasharray="4 4"/>`);
box(645, 1025, 157, 132, 'blue', '13', 'LLM 모델', ['에이전트 공용 추론 엔진', '온프레미스', '교체 가능(추상화 계층)'], { tsz: 18, ssz: 13, lh: 22 });
[['R 태양전파', 'ASSA · R 통계', '태양전파폭발(계획)'], ['S 태양입자', '운영 모델 없음', '(개발 대상)'], ['G 지자기', 'Enlil', '[통합] Bz(계획)'], ['I 전리권', 'KIDA · KIPM', '보완 모델 필요']].forEach(([t, a, b], i) =>
  box(813 + i * 169, 1025, 157, 132, 'blue', '', t, [a, b], { tsz: 18, ssz: 13.5, lh: 25, dash: i === 1 }));
box(645, 1176, 832, 60, 'green', '', '모델 레지스트리 API — 버전 · 성능 · 구동환경 · 불확실성(신뢰구간)', [], { tsz: 17 });
// 검증 · 센터 평가셋 — 분야별 모델 값을 센터가 정답으로 정해 둔 평가셋과 대조한다
group(1543, 938, 385, 330, '검증 · 센터 평가셋');
box(1568, 982, 335, 78, 'blue', '', '평가셋 대조 채점', ['분야별 모델 값 ↔ 센터 평가셋', '적중 · 오경보 · 놓침 · 리드타임'], { tsz: 18, ssz: 14, lh: 22 });
box(1568, 1070, 335, 58, 'blue', '', '성적표 · 채택 기준', ['모델 · 예보관 · 대외 예보(SWPC)'], { tsz: 17, ssz: 13.5, lh: 21 });
cyl(1580, 1138, 311, 120, '', '센터 평가셋(정답)', ['분야별로 센터가 확정 · 판정 규칙 포함', '이벤트 · 등급 · 실측(감시위성 · 궤도 등)']);
box(70, 1315, 1858, 52, 'gray', '', '인프라: 온프레미스 GPU · 내부망/외부망 단방향 반입 · 감사 로그(에이전트 호출 로그 포함) · 형상관리', [], { tsz: 18 });
// 흐름
arrow([[913, 110], [913, 216]], false); lab(970, 128, '15', '요청 · 질의');
arrow([[771, 338], [771, 473]], false); lab(830, 407, '16', '요청 전달');
arrow([[913, 475], [913, 340]], false); lab(1000, 407, '30', '응답 · 에이전트 로그');
arrow([[427, 338], [427, 497]], false); lab(500, 407, '29', '승인 · 최종 등록');
arrow([[1650, 475], [1650, 336]], false); lab(1702, 407, '27', '초안 생성');
arrow([[1650, 224], [1650, 65], [1230, 65]], false); lab(1390, 50, '28', '초안 전달');
arrow([[483, 514], [648, 514]], true); lab(566, 476, '23', '깨움', '(새 이벤트)');
arrow([[620, 638], [485, 638]], false); lab(556, 598, '19', '기록', '(승인 제안)');
arrow([[483, 793], [618, 793]], true); lab(556, 753, '18', '업무 인지', '· 정보 조회');
arrow([[213, 962], [213, 865]], true); lab(266, 893, '', '스키마 매핑', '· 적재');
arrow([[389, 962], [389, 865]], true); lab(452, 893, '22', '제안', '(승인 후 반영)');
arrow([[189, 1122], [189, 1090]], false);
arrow([[494, 1090], [643, 1090]], false); lab(560, 1074, '21', '입력 데이터');
arrow([[756, 886], [756, 1023]], false, null, 0, 0, 'start', true); lab(890, 913, '26', '추론 호출 · 응답(모든 에이전트 공용)');
arrow([[1096, 884], [1096, 936]], false); lab(1260, 913, '20', '툴 호출(MCP · 온톨로지가 모델을 찾아 줌)');
arrow([[1477, 1090], [1523, 1090], [1523, 1021], [1566, 1021]], false); lab(1522, 1112, '24', '모델', '결과');
arrow([[1736, 1268], [1736, 1291], [53, 1291], [53, 827], [93, 827]], false); lab(1015, 1296, '25', '평가 결과 축적');
txt(1928, 1566, '화면은 맨 위 계층에서 아래를 꺼내 쓸 뿐 — 화면이 바뀌어도 아래 구조는 그대로예요.', 15, 400, 'end', '#555');
// 범례
txt(90, 1415, '범례', 20, 700, 'start');
[['blue', '처리 구성요소'], ['key', '공통 온톨로지(중심)'], ['green', '연계 · 외부 · 산출물'], ['gray', '저장소 · 인프라']].forEach(([k, l], i) => {
  const [f, s2] = pal(k);
  o.push(`<rect x="90" y="${1432 + i * 32}" width="40" height="22" fill="${f}" stroke="${s2}" stroke-width="2"/>`); txt(146, 1449 + i * 32, l, 16, 400, 'start');
});
[['요청 · 데이터', false, false], ['지식 · 참조 · 깨움', true, false], ['호출 · 응답(A2A 등)', false, true]].forEach(([l, d, b], i) => {
  arrow([[386, 1443 + i * 32], [444, 1443 + i * 32]], d, null, 0, 0, 'start', b); txt(460, 1449 + i * 32, l, 16, 400, 'start');
});
// 바뀐 점
o.push(`<rect x="1025" y="1392" width="903" height="150" rx="8" fill="#fafafa" stroke="#ccc" stroke-width="1.4"/>`);
txt(1046, 1420, 'v0.4 → v0.5 변경', 17, 700, 'start');
['· 검증 묶음: \'R2O 테스트베드\' → \'센터 평가셋\'. 분야별 모델 값을 센터가 정답으로 정해 둔 평가셋과 대조해 채점', '· 테스트베드는 모델이 플랫폼에 들어오기 전에 거치는 별도 검증 단계 — 이 구조 밖에 둠', '· 검증 자료(감시위성 · 궤도)는 평가셋의 근거 자료로 흡수, 검증 Agent는 평가셋 대조를 맡음']
  .forEach((l, i) => txt(1046, 1452 + i * 28, l, 14.5, 400, 'start', '#333'));

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${o.join('')}</svg>`;
const out = process.argv[2], fd = process.argv[3];
const r = new Resvg(svg, { fitTo: { mode: 'width', value: 2920 }, font: { fontFiles: [path.join(fd, 'NanumGothic-Regular.ttf'), path.join(fd, 'NanumGothic-Bold.ttf')], loadSystemFonts: false, defaultFontFamily: F } });
fs.writeFileSync(out, r.render().asPng());
fs.writeFileSync(out.replace(/\.png$/, '.svg'), svg);
console.log('wrote', out);
