// 작품 상세에서 나갈 때 돌아갈 화면을 기억한다(Awards에서 연 작품은 Awards의 같은 위치로).
const KEY = 'dah.returnTo'

export function saveReturn(path, workId) {
  const scroller = document.getElementById('scroller')
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ path, workId: String(workId), scroll: scroller ? scroller.scrollTop : 0 }))
  } catch { /* 저장소를 못 쓰면 기본 동작 */ }
}

export function readReturn() {
  try { return JSON.parse(sessionStorage.getItem(KEY) || 'null') } catch { return null }
}

export function clearReturn() {
  try { sessionStorage.removeItem(KEY) } catch { /* 무시 */ }
}
