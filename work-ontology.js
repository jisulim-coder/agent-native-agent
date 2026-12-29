'use strict';
// work-ontology.js — 워크 온톨로지: 이 ANA의 업무 항목이 어떤 종류이고 서로 어떻게 이어지는지.
// Knowledge › Ontology가 이 선언을 그대로 보이고, graph-index.js가 이걸로 업무 항목과 연결을 그래프로 만든다.
//
// 베이스는 아무 종류도 선언하지 않는다 — Work 화면이 없는 ANA의 그래프는 비어 있어야 맞다.
// 에이전트가 PRD에서 Work 화면을 만들면(견적·리드·주문…) 그 데이터를 work-graph.json에 종류마다 배열 하나로 두고
// 여기에 종류를 선언한다. 그러면 그 항목이 지식그래프와 한 그래프에 들어가고(개체의 items, 사실의 끝점),
// 데이터 변경 제안(POST /api/agent {diff:{add:[{list:'quotes', …}]}})이 그 배열에 적용된다.
//
// 자세한 형식·버전 규칙·순서는 skills/ontology/SKILL.md.
//
// meta:        { version, modified, creator, lang } — 온톨로지를 고칠 때마다 version을 올린다(이름 바꿈·삭제 = 앞자리, 추가 = 가운데, 글만 = 끝자리)
// description: [[소제목, [[문장, ['C:Quote', 'R:quoteFor', 'P:Quote.amount', 'RULE:R1']], …]], …] — Knowledge › Ontology의 설명 글
// classes:   { id, label, desc, list, title, align[], props[] }
//            list  = work-graph.json에서 이 종류의 항목이 든 배열 이름
//            title = 항목의 이름을 정하는 함수(없으면 title → name → text 첫 줄)
//            align = 표준 상위 개념(예: 'prov:Entity') → rdfs:subClassOf
//            props = Datatype Property { id, label, type: 'xsd:string'…, values?, many?, who?, desc, sub? }
// relations: { id, label, desc, from[], to[], made, field, functional?, align[]? }
//            id는 lowerCamelCase(quoteFor) — 옛 UPPER_SNAKE(QUOTE_FOR)도 읽지만 새로 쓰지 않는다
//            functional: true = 하나만(owl:FunctionalProperty)
//            made: 'explicit' — 사람·에이전트가 연결로 만든다(work-graph.json links[], POST /api/link)
//                  'derived'  — 항목의 필드에서 계산한다. field = 'Class.prop'
//                               to가 Day면 그 필드의 날짜(YYYY-MM-DD)로 Day 노드(day:YYYY-MM-DD)를 만들어 잇고,
//                               아니면 그 필드의 id(하나 또는 배열)로 잇는다
//
// 예) 견적 ANA:
//   classes: [
//     { id: 'Lead',  label: 'Lead',  list: 'leads',  desc: 'A company that asked for a price', title: (x) => x.name },
//     { id: 'Quote', label: 'Quote', list: 'quotes', desc: 'A price we sent' },
//     { id: 'Day',   label: 'Day',   desc: 'A calendar day (computed from dates)' },
//   ],
//   relations: [
//     { id: 'quoteFor', label: 'quote for', from: ['Quote'], to: ['Lead'], made: 'derived',  field: 'Quote.lead', functional: true, desc: 'The lead this quote was sent to' },
//     { id: 'sentOn',   label: 'sent on',   from: ['Quote'], to: ['Day'],  made: 'derived',  field: 'Quote.sentAt' },
//     { id: 'refersTo', label: 'refers to', from: ['*'],     to: ['*'],    made: 'explicit', desc: 'Manual reference between two work items' },
//   ],
//   rules: [ { id: 'R1', label: 'A sent quote has an amount', on: ['Quote'], shacl: 'sh:targetClass {C:Quote} ; sh:property [ sh:path {P:Quote.amount} ; sh:minCount 1 ]' } ],
//   (규칙을 지금 데이터로 검사하려면 옆에 work-rules.js — checkRules(lists) → { R1: {checked, bad, unknown, unknownWhy, examples} })

const p = (id, label, type, desc, who, sub) => {
  const [t, vals] = String(type).split('|');
  return { id, label, type: t.replace(/\[\]$/, ''), ...(/\[\]$/.test(t) ? { many: true } : {}), ...(vals ? { values: vals.split(',') } : {}), desc, ...(who ? { who } : {}), ...(sub ? { sub } : {}) };
};

// 우주환경센터 공통 온톨로지 v0.2 — R·S·G·I 대분류 → 현상 → 데이터셋·모델 → 업무 ANA
module.exports = {
  meta: { version: '0.5.1', modified: '2026-12-29', creator: 'AI Factory', lang: 'ko' },
  description: [
    ['뼈대', [
      ['모든 것은 우주환경 대분류 R(태양전파)·S(태양입자)·G(지자기)·I(전리권) 중 하나 이상에 속한다.', ['C:Domain']],
      ['현상(플레어, CME, 지자기폭풍, TEC 교란 등)은 한 대분류 아래에 놓인다.', ['C:Phenomenon', 'R:phenomenonOf']],
    ]],
    ['자산', [
      ['데이터셋은 어느 대분류에 쓰이는지, 어떤 현상을 관측하는지, 지금 어떻게 접근하는지(API·화면 확인·미사용)를 가진다.', ['C:Dataset', 'R:datasetDomain', 'R:observes', 'P:Dataset.access']],
      ['모델은 한 대분류에 속하고, 현상을 예측하며, 데이터셋을 입력으로 받는다.', ['C:Model', 'R:modelDomain', 'R:predicts', 'R:usesData']],
      ['모델의 단계(운영·연구·계획)로 운영 모델이 없거나 하나뿐인 분야를 짚는다.', ['P:Model.stage']],
    ]],
    ['이벤트 차트', [
      ['이벤트는 실제로 일어난 플레어·CME·폭풍 하나다. 관측, 모델 결과, 예보, 검증 등 모든 기록이 이벤트에 모인다.', ['C:Event', 'R:eventOf', 'R:eventDomain', 'R:startedOn']],
      ['이벤트는 앞선 이벤트에서 이어질 수 있다(플레어 → CME → 지자기폭풍 → 전리권 교란).', ['R:causedBy']],
      ['관측 기록은 어느 데이터셋에서 나왔는지, 모델 결과는 어느 모델이 어떤 확률과 신뢰구간을 냈는지 남긴다.', ['C:Observation', 'R:observationFor', 'R:fromDataset', 'C:ModelRun', 'R:runFor', 'R:runOf', 'P:ModelRun.ci']],
      ['예보·경보는 근거가 된 모델 결과를 가리키고, 검증은 그 예보가 맞았는지를 남긴다.', ['C:Forecast', 'R:forecastFor', 'R:basedOn', 'C:Verification', 'R:verifies', 'P:Verification.outcome']],
      ['인사이트는 여러 이벤트와 데이터를 가로지른 연관 가설이며, 사람이 채택하거나 기각한다.', ['C:Insight', 'R:insightOn', 'R:insightData', 'P:Insight.status']],
      ['모든 기록은 그 기록을 쓴 업무 ANA를 남긴다.', ['R:recordedBy']],
      ['공개 경보에서 가져온 이벤트는 출처와 출처 번호를 남겨 같은 경보를 두 번 들이지 않는다.', ['P:Event.source', 'P:Event.sourceId']],
    ]],
    ['예보와 수요자', [
      ['예보문은 분야와 날짜를 갖고, 수요자(위성·항공·항법·방송통신)마다 다르게 쓸 수 있다.', ['P:Forecast.domain', 'P:Forecast.day', 'R:forAudience', 'C:Stakeholder']],
      ['수요자는 자신이 영향을 받는 대분류를 가진다.', ['R:caresAbout', 'P:Stakeholder.concerns']],
    ]],
    ['모델 성적표', [
      ['모델 결과는 예측 대상, 확률, 예측 창을 갖고, 창이 지나면 실제로 일어났는지를 채운다 — 이것으로 모델마다 점수를 매긴다.', ['P:ModelRun.target', 'P:ModelRun.prob', 'P:ModelRun.windowEnd', 'P:ModelRun.observed']],
      ['기후값·지속 같은 기준선과 예보관의 확률예보도 모델로 등록해 같은 기준으로 채점한다.', ['P:Model.stage']],
    ]],
    ['예보 검증', [
      ['대외 예보(SWPC 예상·경고)도 예보 창과 예상 K를 가진 예보로 받는다. 취소되면 상태가 취소다.', ['P:Forecast.source', 'P:Forecast.windowStart', 'P:Forecast.targetK']],
      ['창이 지나면 실제 최대 Kp로 적중·오경보를 매기고, 예보 없이 온 폭풍은 놓침으로 남긴다. 리드타임도 함께 남긴다.', ['C:Verification', 'P:Verification.observedK', 'P:Verification.leadHours']],
    ]],
    ['업무 · 분야 ANA', [
      ['업무 ANA(예보·데이터·검증·인사이트)는 모두 같은 온톨로지를 읽고, 맡은 대분류의 데이터와 모델을 가져다 쓴다.', ['C:AgentRole', 'R:covers', 'R:readsModel']],
      ['분야 전문 ANA(태양·태양권·방사선·전리권·지자기)는 자기 분야의 현상을 상시 지켜본다.', ['P:AgentRole.kind', 'R:watches']],
    ]],
  ],
  classes: [
    { id: 'Domain', label: '대분류', list: 'domains', desc: '우주환경 대분류 R·S·G·I', title: (x) => `${x.code} ${x.name}`, align: ['skos:Concept'],
      props: [p('code', '코드', 'xsd:string|R,S,G,I', '대분류 코드'), p('name', '이름', 'xsd:string', '태양전파 등'), p('impact', '영향', 'xsd:string', '무엇에 영향을 주는가')] },
    { id: 'Phenomenon', label: '현상', list: 'phenomena', desc: '관측·예측 대상이 되는 우주환경 현상', title: (x) => x.name, align: ['skos:Concept'],
      props: [p('name', '이름', 'xsd:string', ''), p('domain', '대분류', 'xsd:string', 'Domain id'), p('desc', '설명', 'xsd:string', '')] },
    { id: 'Dataset', label: '데이터셋', list: 'datasets', desc: '센터 내부·외부 관측자료와 과거 자료', title: (x) => x.name, align: ['dcat:Dataset'],
      props: [p('name', '이름', 'xsd:string', ''), p('domains', '대분류', 'xsd:string[]', 'Domain id들'), p('phenomena', '관측 현상', 'xsd:string[]', 'Phenomenon id들'),
        p('origin', '출처', 'xsd:string|internal,external,planned', '센터 자체·외부기관·계획'), p('provider', '제공처', 'xsd:string', 'NOAA, 센터 등'),
        p('access', '접근', 'xsd:string|api,manual,none', 'api = 자동 수집, manual = 화면 확인·수작업, none = 쓰지 않음'), p('period', '기간', 'xsd:string', ''), p('note', '메모', 'xsd:string', '')] },
    { id: 'Model', label: '모델', list: 'models', desc: '예측·분석 모델과 알고리즘', title: (x) => x.name, align: ['prov:SoftwareAgent'],
      props: [p('name', '이름', 'xsd:string', ''), p('domain', '대분류', 'xsd:string', 'Domain id'), p('phenomena', '예측 현상', 'xsd:string[]', ''), p('inputs', '입력 데이터', 'xsd:string[]', 'Dataset id들'),
        p('stage', '단계', 'xsd:string|operational,research,planned,baseline,forecaster', '운영·연구·계획·기준선(성능 비교용)·예보관(사람 확률예보)'), p('origin', '출처', 'xsd:string|internal,external', ''), p('output', '산출물', 'xsd:string', ''), p('uncertainty', '불확실성 제공', 'xsd:boolean', '신뢰구간을 내는가'), p('note', '메모', 'xsd:string', '')] },
    { id: 'AgentRole', label: '업무 ANA', list: 'agents', desc: '공통 온톨로지를 읽어 일하는 업무별 ANA', title: (x) => x.name, align: ['prov:SoftwareAgent'],
      props: [p('name', '이름', 'xsd:string', ''), p('role', '하는 일', 'xsd:string', ''), p('domains', '맡은 대분류', 'xsd:string[]', ''), p('models', '읽는 모델', 'xsd:string[]', ''), p('status', '상태', 'xsd:string|active,planned', ''), p('kind', '종류', 'xsd:string|task,domain', '업무 ANA · 분야 전문 ANA'), p('phenomena', '지켜보는 현상', 'xsd:string[]', '')] },
    { id: 'Event', label: '이벤트', list: 'events', desc: '실제로 일어난 우주환경 이벤트 하나 — 모든 기록이 모이는 차트', title: (x) => x.title, align: ['prov:Activity'],
      props: [p('title', '제목', 'xsd:string', ''), p('phenomenon', '현상', 'xsd:string', 'Phenomenon id'), p('domains', '대분류', 'xsd:string[]', ''), p('startAt', '시작', 'xsd:dateTime', 'UTC'), p('day', '날짜', 'xsd:date', '시작한 날(UTC)'), p('endAt', '끝', 'xsd:dateTime', ''),
        p('scale', '등급', 'xsd:string', 'R2, G3 등'), p('status', '상태', 'xsd:string|ongoing,ended,verified', '진행 · 종료 · 검증 완료'), p('cause', '원인 이벤트', 'xsd:string', 'Event id'), p('summary', '요약', 'xsd:string', ''), p('sample', '예시', 'xsd:boolean', '실제 기록이 아닌 예시'), p('source', '출처', 'xsd:string', 'NOAA SWPC, 센터 등'), p('sourceId', '출처 번호', 'xsd:string', '경보 일련번호 등 — 중복 방지')] },
    { id: 'Observation', label: '관측 기록', list: 'observations', desc: '이벤트에 대한 관측 한 건', title: (x) => x.title, align: ['prov:Entity'],
      props: [p('title', '내용', 'xsd:string', ''), p('event', '이벤트', 'xsd:string', ''), p('dataset', '데이터셋', 'xsd:string', ''), p('at', '시각', 'xsd:dateTime', ''), p('value', '값', 'xsd:string', ''), p('by', '기록한 ANA', 'xsd:string', ''), p('source', '출처', 'xsd:string', ''), p('sourceId', '출처 번호', 'xsd:string', '')] },
    { id: 'ModelRun', label: '모델 결과', list: 'modelRuns', desc: '모델 한 번 실행의 결과', title: (x) => x.title, align: ['prov:Entity'],
      props: [p('title', '내용', 'xsd:string', ''), p('event', '이벤트', 'xsd:string', ''), p('model', '모델', 'xsd:string', ''), p('at', '시각', 'xsd:dateTime', ''), p('result', '결과', 'xsd:string', ''), p('ci', '신뢰구간', 'xsd:string', '없으면 비움'), p('by', '기록한 ANA', 'xsd:string', ''),
        p('target', '예측 대상', 'xsd:string|flareM24,flareX24', 'M급 이상 플레어 24시간 · X급 플레어 24시간'), p('prob', '확률', 'xsd:decimal', '0~1'), p('windowStart', '예측 창 시작', 'xsd:dateTime', ''), p('windowEnd', '예측 창 끝', 'xsd:dateTime', ''),
        p('observed', '실제 발생', 'xsd:boolean', '예측 창 안에 실제로 일어났는가(검증 후 채움)'), p('sample', '예시', 'xsd:boolean', '')] },
    { id: 'Forecast', label: '예보·경보', list: 'forecasts', desc: '이벤트에 대한 예보문 또는 경보', title: (x) => x.title, align: ['prov:Entity'],
      props: [p('title', '내용', 'xsd:string', ''), p('event', '이벤트', 'xsd:string', '없으면 날짜 예보'), p('kind', '종류', 'xsd:string|forecast,alert', ''), p('domain', '분야', 'xsd:string', 'Domain id'), p('audience', '대상', 'xsd:string', 'Stakeholder id — 비우면 일반'), p('day', '예보 날짜', 'xsd:date', ''), p('text', '본문', 'xsd:string', ''), p('level', '등급·확률', 'xsd:string', ''), p('basis', '근거 모델 결과', 'xsd:string[]', 'ModelRun id들'),
        p('status', '상태', 'xsd:string|draft,approved,cancelled', '초안 · 승인 · 취소'), p('at', '시각', 'xsd:dateTime', ''), p('by', '기록한 ANA', 'xsd:string', ''),
        p('source', '출처', 'xsd:string', '센터 · NOAA SWPC'), p('sourceId', '출처 번호', 'xsd:string', ''), p('windowStart', '예보 창 시작', 'xsd:dateTime', ''), p('windowEnd', '예보 창 끝', 'xsd:dateTime', ''), p('targetK', '예상 K', 'xsd:integer', '지자기 예보의 예상 K(5=G1)')] },
    { id: 'Verification', label: '검증', list: 'verifications', desc: '예보·모델 결과가 맞았는지', title: (x) => x.title, align: ['prov:Entity'],
      props: [p('title', '내용', 'xsd:string', ''), p('event', '이벤트', 'xsd:string', ''), p('forecast', '예보', 'xsd:string', ''), p('outcome', '결과', 'xsd:string|hit,miss,falseAlarm,pending', '적중 · 놓침 · 오경보 · 대기'), p('at', '시각', 'xsd:dateTime', ''), p('by', '기록한 ANA', 'xsd:string', ''),
        p('observedK', '실제 최대 Kp', 'xsd:decimal', ''), p('leadHours', '리드타임(시간)', 'xsd:decimal', '예보 발표부터 실제 도달까지'), p('note', '메모', 'xsd:string', ''), p('source', '출처', 'xsd:string', '')] },
    { id: 'Insight', label: '인사이트', list: 'insights', desc: '여러 이벤트·데이터를 가로지른 연관 가설', title: (x) => x.title, align: ['prov:Entity'],
      props: [p('title', '내용', 'xsd:string', ''), p('events', '이벤트', 'xsd:string[]', ''), p('datasets', '근거 데이터', 'xsd:string[]', ''), p('evidence', '근거', 'xsd:string', ''), p('status', '상태', 'xsd:string|candidate,accepted,rejected', '후보 · 채택 · 기각'), p('by', '기록한 ANA', 'xsd:string', '')] },
    { id: 'Stakeholder', label: '수요자', list: 'stakeholders', desc: '예보를 받아 쓰는 곳 — 위성·항공·항법·방송통신', title: (x) => x.name, align: ['prov:Agent'],
      props: [p('name', '이름', 'xsd:string', ''), p('sector', '분야', 'xsd:string|satellite,aviation,navigation,broadcast', ''), p('domains', '관심 대분류', 'xsd:string[]', ''), p('concerns', '걱정하는 영향', 'xsd:string', '')] },
    { id: 'Day', label: '날짜', desc: '달력 날짜(날짜 필드에서 계산)' },
  ],
  relations: [
    { id: 'phenomenonOf', label: '현상의 대분류', from: ['Phenomenon'], to: ['Domain'], made: 'derived', field: 'Phenomenon.domain', functional: true, align: ['skos:broader'], desc: '이 현상이 속한 대분류' },
    { id: 'datasetDomain', label: '데이터의 대분류', from: ['Dataset'], to: ['Domain'], made: 'derived', field: 'Dataset.domains', desc: '이 데이터가 쓰이는 대분류' },
    { id: 'observes', label: '관측한다', from: ['Dataset'], to: ['Phenomenon'], made: 'derived', field: 'Dataset.phenomena', desc: '이 데이터가 담는 현상' },
    { id: 'modelDomain', label: '모델의 대분류', from: ['Model'], to: ['Domain'], made: 'derived', field: 'Model.domain', functional: true, desc: '이 모델이 속한 대분류' },
    { id: 'predicts', label: '예측한다', from: ['Model'], to: ['Phenomenon'], made: 'derived', field: 'Model.phenomena', desc: '이 모델이 다루는 현상' },
    { id: 'usesData', label: '입력으로 쓴다', from: ['Model'], to: ['Dataset'], made: 'derived', field: 'Model.inputs', align: ['prov:used'], desc: '모델의 입력 데이터' },
    { id: 'covers', label: '맡는다', from: ['AgentRole'], to: ['Domain'], made: 'derived', field: 'AgentRole.domains', desc: '이 ANA가 맡은 대분류' },
    { id: 'readsModel', label: '모델을 읽는다', from: ['AgentRole'], to: ['Model'], made: 'derived', field: 'AgentRole.models', desc: '이 ANA가 가져다 쓰는 모델' },
    { id: 'eventOf', label: '이벤트의 현상', from: ['Event'], to: ['Phenomenon'], made: 'derived', field: 'Event.phenomenon', functional: true, desc: '이 이벤트가 어떤 현상인가' },
    { id: 'eventDomain', label: '이벤트의 대분류', from: ['Event'], to: ['Domain'], made: 'derived', field: 'Event.domains', desc: '이 이벤트가 걸친 대분류' },
    { id: 'causedBy', label: '이어진 원인', from: ['Event'], to: ['Event'], made: 'derived', field: 'Event.cause', functional: true, optional: true, align: ['prov:wasInformedBy'], desc: '이 이벤트를 일으킨 앞선 이벤트' },
    { id: 'startedOn', label: '시작한 날', from: ['Event'], to: ['Day'], made: 'derived', field: 'Event.day', functional: true },
    { id: 'observationFor', label: '관측 대상 이벤트', from: ['Observation'], to: ['Event'], made: 'derived', field: 'Observation.event', functional: true },
    { id: 'fromDataset', label: '나온 데이터셋', from: ['Observation'], to: ['Dataset'], made: 'derived', field: 'Observation.dataset', functional: true, align: ['prov:wasDerivedFrom'] },
    { id: 'runFor', label: '결과 대상 이벤트', from: ['ModelRun'], to: ['Event'], made: 'derived', field: 'ModelRun.event', functional: true, optional: true },
    { id: 'runOf', label: '실행한 모델', from: ['ModelRun'], to: ['Model'], made: 'derived', field: 'ModelRun.model', functional: true, align: ['prov:wasGeneratedBy'] },
    { id: 'forecastFor', label: '예보 대상 이벤트', from: ['Forecast'], to: ['Event'], made: 'derived', field: 'Forecast.event', functional: true, optional: true },
    { id: 'forAudience', label: '예보 대상', from: ['Forecast'], to: ['Stakeholder'], made: 'derived', field: 'Forecast.audience', functional: true, optional: true, desc: '이 예보문을 받는 수요자(비우면 일반)' },
    { id: 'forecastDomain', label: '예보 분야', from: ['Forecast'], to: ['Domain'], made: 'derived', field: 'Forecast.domain', functional: true, optional: true },
    { id: 'forecastOn', label: '예보 날짜', from: ['Forecast'], to: ['Day'], made: 'derived', field: 'Forecast.day', functional: true, optional: true },
    { id: 'caresAbout', label: '관심 대분류', from: ['Stakeholder'], to: ['Domain'], made: 'derived', field: 'Stakeholder.domains', desc: '이 수요자가 영향을 받는 대분류' },
    { id: 'basedOn', label: '근거 모델 결과', from: ['Forecast'], to: ['ModelRun'], made: 'derived', field: 'Forecast.basis', align: ['prov:wasDerivedFrom'], desc: '예보의 근거가 된 모델 결과' },
    { id: 'verifies', label: '검증한 예보', from: ['Verification'], to: ['Forecast'], made: 'derived', field: 'Verification.forecast', functional: true, optional: true },
    { id: 'watches', label: '지켜보는 현상', from: ['AgentRole'], to: ['Phenomenon'], made: 'derived', field: 'AgentRole.phenomena', desc: '분야 전문 ANA가 상시 지켜보는 현상' },
    { id: 'verificationFor', label: '검증 대상 이벤트', from: ['Verification'], to: ['Event'], made: 'derived', field: 'Verification.event', functional: true, optional: true },
    { id: 'insightOn', label: '인사이트의 이벤트', from: ['Insight'], to: ['Event'], made: 'derived', field: 'Insight.events' },
    { id: 'insightData', label: '인사이트의 근거 데이터', from: ['Insight'], to: ['Dataset'], made: 'derived', field: 'Insight.datasets' },
    { id: 'recordedBy', label: '기록한 ANA', from: ['Observation'], to: ['AgentRole'], made: 'derived', field: 'Observation.by', functional: true, align: ['prov:wasAttributedTo'], desc: '이 기록을 쓴 업무 ANA' },
    { id: 'recordedBy', label: '기록한 ANA', from: ['ModelRun'], to: ['AgentRole'], made: 'derived', field: 'ModelRun.by', functional: true, align: ['prov:wasAttributedTo'] },
    { id: 'recordedBy', label: '기록한 ANA', from: ['Forecast'], to: ['AgentRole'], made: 'derived', field: 'Forecast.by', functional: true, align: ['prov:wasAttributedTo'] },
    { id: 'recordedBy', label: '기록한 ANA', from: ['Verification'], to: ['AgentRole'], made: 'derived', field: 'Verification.by', functional: true, align: ['prov:wasAttributedTo'] },
    { id: 'recordedBy', label: '기록한 ANA', from: ['Insight'], to: ['AgentRole'], made: 'derived', field: 'Insight.by', functional: true, align: ['prov:wasAttributedTo'] },
    { id: 'refersTo', label: '참조', from: ['*'], to: ['*'], made: 'explicit', desc: '두 항목 사이의 수동 연결' },
  ],
};
