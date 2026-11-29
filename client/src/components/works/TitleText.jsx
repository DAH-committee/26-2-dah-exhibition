// TitleText.jsx: 작품 제목을 뜻이 나뉘는 자리에서 줄을 바꿔 보여 준다(68개 제목을 하나씩 보고 정한 규칙).
// 1) 한글 뒤 쉼표 다음 영문: "자유로 향하는 길, / THE WAY TO FREEDOM"
// 2) 끝의 대괄호: "발한, 번지다 / [동해시립도서관 장서표]"
// 3) 문장으로 된 괄호: "내가 오타쿠 행사에 갈 수 있을 리 없잖아! / (사실 무리가 아니었다?!)"
// 4) 앞부분이 6글자 이상이고 전체가 16글자를 넘는 콜론: "Volume up!: / 춘천청소년시립도서관 경험 디자인"
// 나머지는 한 덩어리로 두고 kr()로 낱말 단위 줄바꿈만 다듬는다
import { kr } from '../../utils'

export function titleParts(title = '') {
  const t = title.trim()
  let m = t.match(/^(.*[가-힣].*?,)\s+([A-Za-z][A-Za-z0-9 '’!?&.\-_]+)$/)
  if (m) return [m[1], m[2]]
  m = t.match(/^(.+?)\s+(\[[^\]]+\])$/)
  if (m) return [m[1], m[2]]
  m = t.match(/^(.+?)(\([^)]*\s[^)]*\))$/)
  if (m && m[1].length >= 6) return [m[1].trim(), m[2]]
  // 콜론은 원문 띄어쓰기 그대로 둔다("평창스위스 투어 :"). 영문만 있는 제목(PROJECT: MERRY★TETO)은 나누지 않는다
  m = t.match(/^(.+?\s?:)\s+(.+)$/)
  if (m && /[가-힣]/.test(t) && m[1].replace(/\s?:$/, '').length >= 6 && t.length > 16) return [m[1], m[2]]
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
