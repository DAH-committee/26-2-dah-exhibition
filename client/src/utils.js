// 작품 이미지 경로: 목록은 560px 축소본, 상세는 원본
export const thumbOf = src => (src ? src.replace(/^\/works\//, '/works/thumb/') : '')
export const posterOf = work => work?.pages?.[0] ?? ''

// 같은 입력이면 같은 값을 내는 난수(별자리 배치를 화면마다 고정)
export function seeded(seedText) {
  let h = 2166136261
  for (let i = 0; i < seedText.length; i++) { h ^= seedText.charCodeAt(i); h = Math.imul(h, 16777619) }
  return () => {
    h += 0x6d2b79f5
    let t = h
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// 한국어 줄바꿈 다듬기. 한 글자 낱말(수, 리, 것, 때 같은 의존 명사)은 앞말과 뒷말 모두에 붙여
// "갈 수 있을 리 없잖아" 같은 구절이 줄 중간에서 끊기지 않게 하고,
// 짧은 마지막 낱말은 앞말에 붙여 마지막 줄에 홀로 남지 않게 한다(줄바꿈하지 않는 공백 사용)
const NB = '\u00a0'
const one = t => t.length === 1 && /[가-힣]/.test(t)
// 앞말에 기대는 의존 명사. 이 말은 앞 낱말에, 그 밖의 한 글자 낱말(갈, 할, 더 같은 꾸밈말)은 뒤 낱말에 붙인다
const DEP = new Set(['수', '리', '것', '때', '등', '줄', '뿐', '듯', '채', '척', '데', '번', '중', '안', '쪽', '속', '위', '앞', '뒤', '밖', '옆', '간'])
export function kr(text) {
  if (!text || typeof text !== 'string') return text
  // 낱말에 바로 붙은 괄호 앞에서는 줄을 끊지 않는다(예: 혼(魂))
  return text
    .replace(/([^\s(])\(/g, '$1\u2060(')
    .replace(/([^\s])([\])}])/g, '$1\u2060$2')
    .split('\n')
    .map(line => {
      const w = line.split(' ').filter(Boolean)
      if (w.length < 2) return line
      let out = w[0]
      for (let i = 1; i < w.length; i++) {
        // 마지막 낱말은 4글자 이하로 짧을 때만 앞말에 붙인다(긴 덩어리가 칸보다 넓어져 낱말 중간이 잘리지 않게)
        const lastShort = i === w.length - 1 && w.length >= 3 && w[i].length <= 4
        const glue = (one(w[i]) && DEP.has(w[i])) || (one(w[i - 1]) && !DEP.has(w[i - 1])) || (one(w[i - 1]) && DEP.has(w[i - 1]) && one(w[i + 1] || '')) || lastShort
        out += (glue ? NB : ' ') + w[i]
      }
      return out
    })
    .join('\n')
}
