import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { World } from './World'
import { SCENES, sceneForPath, directionBetween } from './scenes'

// 전환 시간표(초). T = 3.6초 기준: 0 출발, 1.44 덮개 차오름(2.2초까지 완전히 덮임), 1.8 가운데 단어,
// 2.34 장면 교체, 2.95 덮개가 1.5초 동안 천천히 걷힘, 4.32 로고와 메뉴, 4.75 페이지 글자.
// SKY 사이트 실측(2026. 11. 26. 0.25초 간격 캡처): 누른 뒤 약 1.5초에 완전히 덮이고 약 3.1초에 걷히기 시작한다
// 휴대폰은 모든 장면 전환을 1.4배 빠르게
const SPEED = typeof window !== 'undefined' && (window.innerWidth <= 767 || window.matchMedia?.('(pointer: coarse)').matches) ? 1.4 : 1
const T = 3.6 / SPEED
const AT = { cover: T * 0.4, word: T * 0.5, swap: (T / 2) * 1.3, uncover: T * 0.82, chrome: T * 1.2, ui: T * 1.32 }
const WORD_HOLD = T * 0.35 // 단어가 나타나는 데 1.26초, 사라지는 데 1.26초

const SkyContext = createContext(null)
const themeOf = key => (SCENES[key]?.palette === 'night' ? 'night' : 'dusk')

function prefersReduced() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}
function isMobile() {
  return typeof window !== 'undefined' && (window.innerWidth <= 767 || window.matchMedia?.('(pointer: coarse)').matches)
}

export function SkyProvider({ children }) {
  const navigate = useNavigate()
  const location = useLocation()
  const hostRef = useRef(null)
  const worldRef = useRef(null)
  const locRef = useRef(location.pathname)
  const commanded = useRef(null)
  const sceneRef = useRef(null)
  const busy = useRef(false)
  const timers = useRef([])
  const [ui, setUi] = useState(false)
  // reveal: 구름 덮개 아래 장면(작품 목록의 밤 도시 사진 등)이 보이는지. 덮개가 걷히기 시작할 때 켜져 덮개와 함께 1.5초 동안 드러난다
  const [reveal, setReveal] = useState(false)
  const [chrome, setChrome] = useState(false)
  const [word, setWord] = useState({ text: '', on: false })
  const [flying, setFlying] = useState(false)
  const [ready, setReady] = useState(false)
  const reduced = useMemo(prefersReduced, [])

  locRef.current = location.pathname

  const later = (sec, fn) => { timers.current.push(setTimeout(fn, sec * 1000)) }
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = [] }

  const setTheme = key => { document.documentElement.dataset.theme = themeOf(key) }

  // 3D 세계 만들기
  useEffect(() => {
    let world
    let disposed = false
    try {
      world = new World(hostRef.current, { mobile: isMobile(), reduced })
    } catch {
      document.documentElement.classList.add('no-webgl')
      const key = sceneForPath(locRef.current)
      sceneRef.current = key
      setTheme(key)
      setReady(true)
      setUi(true)
      setReveal(true)
      setChrome(true)
      return undefined
    }
    worldRef.current = world
    if (import.meta.env.DEV) window.__sky = world // 개발 점검용
    if (import.meta.env.DEV) window.__world = world
    // 휴대폰 회선이 느려 하늘 그림이 8초 안에 다 오지 않으면 화면부터 연다(무한 로딩 방지). 그림이 다 오면 하늘이 이어서 켜진다
    const slow = setTimeout(() => {
      if (disposed) return
      const key = sceneForPath(locRef.current)
      sceneRef.current = key
      setTheme(key)
      setReady(true)
      setUi(true)
      setReveal(true)
      setChrome(true)
    }, 8000)
    // 휴대폰 메모리가 모자라 그래픽이 끊기면 하늘 없이 글과 작품만 보여 준다
    const lost = e => { e.preventDefault(); document.documentElement.classList.add('no-webgl'); setReady(true); setUi(true); setReveal(true); setChrome(true) }
    world.renderer?.domElement?.addEventListener('webglcontextlost', lost)
    world.load().then(async () => {
      clearTimeout(slow)
      if (disposed) return
      const key = sceneForPath(locRef.current)
      sceneRef.current = key
      setTheme(key)
      await world.setScene(key)
      world.start()
      setReady(true)
      requestAnimationFrame(() => { setUi(true); setReveal(true); setChrome(true) })
    }).catch(() => {
      clearTimeout(slow)
      document.documentElement.classList.add('no-webgl')
      setReady(true)
      setUi(true)
      setReveal(true)
      setChrome(true)
    })
    return () => {
      disposed = true
      clearTimeout(slow)
      world?.renderer?.domElement?.removeEventListener('webglcontextlost', lost)
      clearTimers()
      world?.dispose()
      worldRef.current = null
    }
  }, [reduced])

  // 뒤로 가기, 앞으로 가기로 주소가 바뀐 경우: 페이지는 이미 바뀌었으므로 글자를 잠깐 감추고 같은 하늘을 짧게 날아간다
  useLayoutEffect(() => {
    const path = location.pathname
    if (commanded.current === path) { commanded.current = null; return }
    const key = sceneForPath(path)
    if (!ready) return
    const world = worldRef.current
    const fromKey = sceneRef.current
    clearTimers()
    busy.current = false
    setWord(w => ({ ...w, on: false }))
    sceneRef.current = key
    setTheme(key)
    if (!world || !world.ready || reduced) {
      world?.flyTo(key, { direction: 'None', duration: 0.6 })
      setUi(true)
      setReveal(true)
      setChrome(true)
      return
    }
    const dir = key === fromKey ? 'None' : directionBetween(fromKey, key)
    const D = (dir === 'None' ? 1 : 3.2) / SPEED
    setUi(false)
    setChrome(false)
    setFlying(dir !== 'None')
    world.flyTo(key, { direction: dir, duration: D })
    if (dir !== 'None') {
      world.overlayStart(SCENES[fromKey]?.palette, SCENES[key]?.palette, D, dir)
      later(D * 0.3, () => world.overlayFade(1, 0.55))
      setReveal(false)
      later(D * 0.62, () => { world.overlayFade(0, 0.7); setReveal(true) })
    }
    later(D * 0.8, () => setChrome(true))
    later(D * 0.92, () => { setUi(true); setFlying(false) })
  }, [location.pathname, ready, reduced])

  const flyTo = useCallback((to, { replace = false } = {}) => {
    const from = locRef.current
    if (busy.current || to === from) return
    const fromKey = sceneForPath(from)
    const toKey = sceneForPath(to)
    const world = worldRef.current
    const go = () => { commanded.current = to.split(/[?#]/)[0]; navigate(to, { replace }) }

    // 같은 하늘 안 이동(작품 목록과 작품 상세): 글자만 0.5초 감췄다 보이고, 구름은 짧게 앞으로 밀려 나간다
    if (fromKey === toKey || !world || !world.ready || reduced) {
      busy.current = true
      setUi(false)
      world?.flyTo(toKey, { direction: 'None', duration: 1.2 })
      later(0.5, () => {
        go()
        sceneRef.current = toKey
        setTheme(toKey)
        later(0.25, () => { setUi(true); setChrome(true); busy.current = false })
      })
      return
    }

    // 장면 사이 이동(SKY와 같은 순서): 날아 들어가 2.75초~4초 동안 구름 속으로 완전히 덮이고, 3.25초에 장면과 주소를 바꾼다.
    const dir = directionBetween(fromKey, toKey)
    busy.current = true
    setFlying(true)
    setUi(false)
    setChrome(false)
    world.flyTo(toKey, { direction: dir, duration: T })
    world.overlayStart(SCENES[fromKey]?.palette, SCENES[toKey]?.palette, T, dir)
    later(AT.cover, () => world.overlayFade(1, 0.95))
    setReveal(false) // 떠나는 장면(밤 도시 사진)은 구름이 차오르는 동안 함께 스러진다
    later(AT.uncover, () => { world.overlayFade(0, 1.5); setReveal(true) }) // SKY처럼 천천히 걷히며 다음 장면이 드러난다
    later(AT.word, () => setWord({ text: SCENES[toKey]?.word ?? '', on: true }))
    later(AT.word + WORD_HOLD, () => setWord(w => ({ ...w, on: false })))
    later(AT.swap, () => {
      go()
      sceneRef.current = toKey
      setTheme(toKey)
    })
    later(AT.chrome, () => setChrome(true))
    later(AT.ui, () => { setUi(true); setFlying(false); busy.current = false })
  }, [navigate, reduced])

  // 작품 목록(/works)은 밤 도시 사진이 화면을 다 덮으므로, 드러난 뒤에는 뒤의 3D 하늘 그리기를 멈춰 휴대폰 부담을 줄인다
  useEffect(() => {
    const world = worldRef.current
    if (!world) return undefined
    const covered = location.pathname === '/works' && reveal && !flying
    if (!covered) { world.paused = false; return undefined }
    const t = setTimeout(() => { world.paused = true }, 1800)
    return () => { clearTimeout(t); world.paused = false }
  }, [location.pathname, reveal, flying])

  const value = useMemo(() => ({ flyTo, ui, chrome, flying, ready, reduced, reveal }), [flyTo, ui, chrome, flying, ready, reduced, reveal])

  return (
    <SkyContext.Provider value={value}>
      <div ref={hostRef} className="fixed inset-0 z-canvas" aria-hidden="true" />
      <div
        className="pointer-events-none fixed inset-0 z-word flex items-center justify-center page-x"
        aria-hidden="true"
      >
        <span
          className="t-word text-center text-[#f8f6f2]"
          style={{
            opacity: word.on ? 1 : 0,
            transition: `opacity ${WORD_HOLD}s cubic-bezier(0.45, 0, 0.55, 1)`,
            textShadow: '0 2px 30px rgba(20, 30, 60, 0.18)',
          }}
        >
          {word.text}
        </span>
      </div>
      {children}
    </SkyContext.Provider>
  )
}

export function useSky() {
  const ctx = useContext(SkyContext)
  if (!ctx) throw new Error('useSky must be used inside <SkyProvider>')
  return ctx
}
