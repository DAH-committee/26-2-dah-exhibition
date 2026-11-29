// TitleText.jsx: 작품 제목을 뜻이 나뉘는 자리에서 줄을 바꿔 보여 준다(68개 제목을 하나씩 보고 정한 규칙).
// 1) 한글 뒤 쉼표 다음 영문: "자유로 향하는 길, / THE WAY TO FREEDOM"
// 2) 끝의 대괄호: "발한, 번지다 / [동해시립도서관 장서표]"
// 3) 문장으로 된 괄호: "내가 오타쿠 행사에 갈 수 있을 리 없잖아! / (사실 무리가 아니었다?!)"
// 4) 앞부분이 5글자 이상이고 전체가 16글자를 넘는 콜론: "Volume up!: / 춘천청소년시립도서관 경험 디자인"
// 나머지는 한 덩어리로 두고 kr()로 낱말 단위 줄바꿈만 다듬는다
import { kr } from '../../utils'

// 규칙으로 안 되는 제목은 줄과 묶음을 직접 정한다(줄바꿈하지 않는 공백 \u00a0로 구절을 묶음)
const NB = '\u00a0'
const MANUAL = {
  '말벗-교통 취약계층의 접근성 향상을 위한 강릉 DRT': ['말벗-교통 취약계층의', `접근성${NB}향상을 위한 강릉${NB}DRT`],
  '막국수용사, 닭갈비 왕국을 구해라: 춘천 막국수 닭갈비 축제 문제 개선 프로젝트': [`막국수용사, 닭갈비${NB}왕국을${NB}구해라:`, `춘천 막국수 닭갈비 축제 문제${NB}개선${NB}프로젝트`],
}

// 갈라지면 뜻이 끊기는 구절
const GLUE = ['옮겨놓은 듯한', '실제 여행길로', '먼저 제안하는', 'AI가 먼저', '단 돈...(더보기)', '가사 속', '받을 수 있는', '느낄 수 있는', '갈 수 있을', 'NFC 여행 안내', '문제 개선', '리 없잖아!']

export function titleParts(title = '') {
  let t = title.trim()
  if (MANUAL[t]) return MANUAL[t]
  for (const g of GLUE) t = t.split(g).join(g.replace(/ /g, NB))
  t = t.replace('평창. 이 평창에', `평창.${NB}이${NB}평창에`)
  let m = t.match(/^(.*[가-힣].*?,)\s+([A-Za-z][A-Za-z0-9 '’!?&.\-_]+)$/)
  if (m) return [m[1], m[2]]
  m = t.match(/^(.+?)\s+(\[[^\]]+\])$/)
  if (m) return [m[1], m[2]]
  m = t.match(/^(.+?)(\([^)]*\s[^)]*\))$/)
  if (m && m[1].length >= 6) return [m[1].trim(), m[2]]
  // 콜론은 원문 띄어쓰기 그대로 둔다("평창스위스 투어 :"). 영문만 있는 제목(PROJECT: MERRY★TETO)은 나누지 않는다
  m = t.match(/^(.+?\s?:)\s+(.+)$/)
  if (m && /[가-힣]/.test(t) && m[1].replace(/\s?:$/, '').length >= 5 && t.length > 16) return [m[1], m[2]]
  return [t]
}

export default function TitleText({ title }) {
  const parts = titleParts(title)
  return parts.map((p, i) => (
    <span key={i}>
      {i > 0 && <br />}
      {kr(p)}
    </span>
  ))
}
