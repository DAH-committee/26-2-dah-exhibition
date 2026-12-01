// SkyCity.jsx: 작품 목록 "하늘" 보기.
// 밤에 높은 하늘에서 내려다본 실제 도시 불빛(NASA 우주정거장 사진 ISS064-E-40609, 2021. 3. 2. 서울)을 포스터 색으로 입히고,
// 사이트 하늘과 같은 구름(cloud.webp)이 카메라와 땅 사이를 지나가게 한다. 불빛 하나하나가 집 한 채의 별이다.
// 과목은 불빛이 모인 지역 13곳에 놓는다. 지역을 누르면 고개를 그쪽으로 먼저 돌린 뒤 구름을 뚫고 내려가 다가가고,
// 그 과목 포스터가 아래에서 떠오른다. 돌아올 때는 다시 떠오르며 멀어진다(Esc, 지도 빈 곳 누르기).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSky } from '../../sky/SkyProvider'
import { kr, posterOf, seeded, thumbOf } from '../../utils'
import TitleText from './TitleText'

// 땅 사진 크기(CSS px). 원본 4800 x 3200을 이 크기에 깔고 확대해도 선명하게 쓴다
const GW = 3200
const GH = 2133
// 불빛이 모인 지역(사진 가로, 세로 비율). 아래(가까운 쪽)부터 앞 순서 과목을 놓고 뒤쪽 과목은 먼 쪽에 놓는다
// 사진의 실제 밝기로 고른 불빛이 많은 곳 13곳(밝기를 흐리게 한 지도에서 서로 떨어진 가장 밝은 자리)
const SPOTS = [
  [0.635, 0.725], [0.521, 0.709], [0.748, 0.675], [0.231, 0.622], [0.435, 0.594], [0.335, 0.506], [0.548, 0.481],
  [0.838, 0.478], [0.25, 0.391], [0.508, 0.316], [0.331, 0.269], [0.602, 0.197], [0.742, 0.172],
]
const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const lerp = (a, b, t) => a + (b - a) * t

// 카메라: 땅 위 초점(cx, cy), 숙임 tilt(도), 방향 head(도), 확대 zoom
function overview(t, mouse, still, mobile) {
  if (mobile) {
    // 모바일: 사진을 90도 돌려 세로로 세우고, 거의 바로 위에서 내려다본다
    return { cx: GW * 0.5, cy: GH * 0.5, tilt: 16, head: 90, zoom: 0.26 }
  }
  // 지도는 움직이지 않는다
  return { cx: GW * 0.53, cy: GH * 0.56, tilt: 50, head: 0, zoom: 0.5 }
}
// 고른 지역으로 다가간 카메라. 데스크탑은 지역이 화면 왼쪽 27% 자리에, 모바일은 위쪽 24% 자리에 온다(오른쪽, 아래쪽은 포스터 자리)
function closeUp(spot, from, mobile, W, H, fit) {
  if (mobile) {
    // 휴대폰: 고른 지역은 Works 제목 아래 좁은 띠(화면 위 23% 자리)에, 그 아래부터 작품 칸
    const zoom = 0.5
    return { cx: spot.x + (H * 0.3) / zoom, cy: spot.y, tilt: 10, head: from.head, zoom }
  }
  const zoom = 1.9
  // 지역 불빛을 왼쪽 빈 칸(여백부터 포스터 칸 앞까지)의 한가운데에 둔다
  const off = W / 2 - leftArea(W).center
  return { cx: spot.x + off / (zoom * fit), cy: spot.y + 30, tilt: 30, head: from.head, zoom }
}
// 붙여 쓴 과목명은 뜻이 나뉘는 자리에서만 줄을 바꾼다
const SUBJECT_BREAK = { 'AI서비스기획과프로토타이핑': ['AI서비스기획과', '프로토타이핑'], '플랫폼콘텐츠기획과전략': ['플랫폼콘텐츠', '기획과전략'] }
function subjectLines(name) {
  const p = SUBJECT_BREAK[name]
  if (!p) return kr(name)
  return p.map((t, i) => <span key={i}>{i > 0 && <wbr />}{t}</span>)
}
// 데스크탑에서 고른 과목일 때 왼쪽 빈 칸: 왼쪽 여백(--page-x)부터 포스터 칸(오른쪽 54%) 앞 40px까지
export function leftArea(W) {
  const pageX = clamp(W * 0.0556, 20, 96)
  const right = W * 0.46 - 40
  return { left: pageX, right, center: (pageX + right) / 2, width: right - pageX }
}
// 고개(head)는 앞 40%에서 먼저 돌리고, 확대와 숙임은 뒤에서 천천히. 가는 쪽으로 몸을 살짝 기울인다
function blend(a, b, k) {
  // 한 번에 부드럽게: 모든 값이 같은 곡선(천천히 출발, 천천히 안착)을 따른다. 물러서기, 흔들기 없음
  const m = ease(k)
  return {
    cx: lerp(a.cx, b.cx, m),
    cy: lerp(a.cy, b.cy, m),
    tilt: lerp(a.tilt, b.tilt, m),
    head: lerp(a.head, b.head, m),
    zoom: a.zoom * Math.pow(b.zoom / a.zoom, m),
  }
}

// 지역 불빛: 사진의 밝기를 투명도로 바꾸고 사이트 별빛 금색으로 칠한다. 아주 밝은 곳은 흰빛, 가장자리는 서서히 사라진다
function makeLit(img, cx, cy, R, w, h) {
  const d = Math.ceil(R * 2)
  const core = document.createElement('canvas')
  core.width = d
  core.height = d
  const c = core.getContext('2d', { willReadFrequently: true })
  c.drawImage(img, ((cx - R) / w) * img.naturalWidth, ((cy - R) / h) * img.naturalHeight, (d / w) * img.naturalWidth, (d / h) * img.naturalHeight, 0, 0, d, d)
  const data = c.getImageData(0, 0, d, d)
  const p = data.data
  let sa = 0, sx = 0, sy = 0 // 불빛 무게중심(밝게 켜지는 자리의 가운데)
  for (let y = 0; y < d; y++) {
    for (let x = 0; x < d; x++) {
      const k = (y * d + x) * 4
      const r = Math.hypot(x - R, y - R) / R
      const fall = r >= 1 ? 0 : Math.pow(1 - r * r, 1.4)
      const L = (0.3 * p[k] + 0.55 * p[k + 1] + 0.15 * p[k + 2]) / 255
      const a = Math.min(1, Math.max(0, (L - 0.1) / 0.42) + 0.16 * fall) * fall
      const hot = Math.min(1, Math.max(0, (L - 0.82) / 0.18))
      p[k] = 255
      p[k + 1] = 214 + 30 * hot
      p[k + 2] = 140 + 90 * hot
      p[k + 3] = Math.round(a * 255)
      const wgt = a * a
      sa += wgt
      sx += wgt * x
      sy += wgt * y
    }
  }
  c.putImageData(data, 0, 0)
  const q = Math.max(8, Math.round(d / 9))
  const glow = document.createElement('canvas')
  glow.width = q
  glow.height = q
  glow.getContext('2d').drawImage(core, 0, 0, q, q)
  return { core, glow, d, ox: sa ? sx / sa - R : 0, oy: sa ? sy / sa - R : 0 }
}

function useMobile() {
  // 휴대폰과 세로로 세운 태블릿(1099px 이하 세로 화면)은 위 지역, 아래 포스터 배치
  const q = '(max-width: 767px), (max-width: 1099px) and (orientation: portrait)'
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches)
  useEffect(() => {
    const mm = window.matchMedia(q)
    const on = () => setM(mm.matches)
    mm.addEventListener('change', on)
    return () => mm.removeEventListener('change', on)
  }, [])
  return m
}

export default function SkyCity({ groups, selected, onSelect }) {
  const { flyTo, reveal, ui } = useSky()
  const mobile = useMobile()
  // 무대 단위(U): 휴대폰은 땅을 0.35배 크기로 깔고 카메라 확대를 그만큼 키운다. 보이는 모습은 같고 브라우저가 그리는 면적만 1/8로 준다
  const U = mobile ? 0.35 : 1
  // 휴대폰 움직임 속도 1.4배
  const SPEED = mobile ? 1.4 : 1
  const wrap = useRef(null)
  const stage = useRef(null)
  const halos = useRef([])
  const ground = useRef(null)
  const litCache = useRef(new Map())
  // 고른 지역의 실제 불빛 가운데(땅 좌표). 사진 밝기에 따라 표시 자리(spot)와 조금 어긋난다
  const litCenter = i => {
    const sp = spots[i]
    const img = photo.current
    if (!sp || !img || !img.complete || !img.naturalWidth) return sp
    const S = mobile ? 0.5 : 0.75
    const w = Math.round(GW * S)
    const h = Math.round(GH * S)
    const key = `${i}-1`
    let lit = litCache.current.get(key)
    if (!lit) {
      lit = makeLit(img, sp.x * S, sp.y * S, sp.R * S * 1.18, w, h)
      litCache.current.set(key, lit)
    }
    return { ...sp, x: sp.x + lit.ox / S, y: sp.y + lit.oy / S }
  }
  useEffect(() => { litCache.current = new Map() }, [mobile])
  const photo = useRef(null)
  const labels = useRef([])
  const touchX = useRef(null)
  const focusRef = useRef(null)
  const spots = useMemo(
    () => groups.map((g, i) => {
      const [u, v] = SPOTS[i % SPOTS.length]
      // 불빛이 살아나는 반경: 작품이 많을수록 넓다(1점 70, 10점 약 190)
      const R = 32 + Math.sqrt(g.works.length) * 50
      return { ...g, x: u * GW, y: v * GH, R }
    }),
    [groups],
  )
  const clouds = useMemo(() => {
    const rnd = seeded('sky-city-clouds')
    // 과목 지역 위에는 구름을 두지 않는다(지역 가운데에서 구름 크기의 절반 넘게 떨어진 자리만)
    const free = (x, y, size) => spots.every(sp => Math.hypot(sp.x - x, sp.y - y) > sp.R + size * 0.42)
    const out = []
    for (let tries = 0; out.length < 11 && tries < 400; tries++) {
      const x = rnd() * GW * 1.3 - GW * 0.15
      const y = rnd() * GH * 1.2 - GH * 0.1
      const size = 700 + rnd() * 1000
      if (free(x, y, size)) out.push({ x, y, size })
    }
    return out.map((c, i) => ({
      x: c.x,
      y: c.y,
      z: 120 + rnd() * 520,
      s: c.size,
      r: rnd() * 360,
      o: 0.22 + rnd() * 0.3,
      v: 6 + rnd() * 10,
      i,
    }))
  }, [spots])
  const st = useRef({ mode: 'overview', from: null, to: null, start: 0, dir: 1, cam: null, mouse: { x: 0, y: 0 }, sel: -1 })
  const [phase, setPhase] = useState('overview')
  const [hover, setHover] = useState(null)
  const selIndex = selected ? spots.findIndex(s => s.subject.id === selected) : -1
  // 이름표 모양이 바뀌면(마우스 올림, 고름, 단계) 다음 프레임에 자리를 다시 잰다
  useEffect(() => { st.current.dirty = (st.current.dirty || 0) + 1 }, [hover, phase, selIndex, mobile])
  useEffect(() => { halos.current.forEach((h, i) => { if (h && i !== selIndex && spots[i]) h.style.left = `${spots[i].x * U}px` }) }, [selIndex, spots, U])

  const goTo = useCallback((i, instant = false) => {
    const s = st.current
    const now = performance.now()
    const box = wrap.current
    const W = box ? box.clientWidth : 1440
    const H = box ? box.clientHeight : 800
    const fit = mobile ? 1 : clamp(W / 1440, 0.85, 2.4)
    const from = s.cam || overview(now / 1000, s.mouse, reduced(), mobile)
    s.from = from
    s.to = closeUp(litCenter(i), from, mobile, W, H, fit)
    s.dir = spots[i].x > from.cx ? 1 : -1
    s.sel = i
    s.start = now
    s.mode = instant || reduced() ? 'close' : 'going'
    setPhase(s.mode)
  }, [spots, mobile])
  const goBack = useCallback(() => {
    const s = st.current
    if (s.mode === 'overview' || s.mode === 'back') return
    s.from = s.cam
    s.start = performance.now()
    s.dir = -s.dir
    s.mode = reduced() ? 'overview' : 'back'
    if (s.mode === 'overview') s.sel = -1
    setPhase(s.mode)
  }, [])

  useEffect(() => {
    const s = st.current
    if (selIndex >= 0 && (s.sel !== selIndex || s.mode === 'overview' || s.mode === 'back')) goTo(selIndex, !s.cam)
    if (selIndex < 0 && s.sel >= 0) goBack()
  }, [selIndex, goTo, goBack])

  // 땅 그리기: 사진 전체는 깊은 밤으로 누르고, 과목 지역만 실제 불빛이 살아난다. 고르거나 마우스를 올린 곳은 더 밝다
  const paint = useCallback(() => {
    const cv = ground.current
    const img = photo.current
    if (!cv || !img || !img.complete) return
    const S = mobile ? 0.5 : 0.75 // 캔버스 해상도(땅 CSS 크기 대비). 모바일은 가볍게
    const w = Math.round(GW * S)
    const h = Math.round(GH * S)
    if (cv.width !== w) { cv.width = w; cv.height = h }
    const ctx = cv.getContext('2d')
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    // 바탕: 도시 결은 희미하게 남기고 사이트 밤하늘 보라(53, 58, 127)로 덮는다
    ctx.drawImage(img, 0, 0, w, h)
    ctx.fillStyle = 'rgba(46, 50, 116, 0.84)'
    ctx.fillRect(0, 0, w, h)
    spots.forEach((sp, i) => {
      const on = hover === i || selIndex === i
      const boost = on ? 1 : selIndex >= 0 ? 0.28 : 0.82
      const R = sp.R * S * (on ? 1.18 : 1)
      const key = `${i}-${on ? 1 : 0}`
      let lit = litCache.current.get(key)
      if (!lit) {
        lit = makeLit(img, sp.x * S, sp.y * S, R, w, h)
        litCache.current.set(key, lit)
      }
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = boost
      ctx.drawImage(lit.core, sp.x * S - R, sp.y * S - R)
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = boost * (on ? 0.55 : 0.35)
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(lit.glow, sp.x * S - R, sp.y * S - R, lit.d, lit.d)
    })
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }, [spots, hover, selIndex, mobile])
  useEffect(() => {
    if (!photo.current) {
      const img = new Image()
      img.decoding = 'async'
      img.src = mobile ? '/earth/seoul-night-1600.webp' : '/earth/seoul-night.webp' // 휴대폰과 세로 태블릿은 땅 캔버스(1600px)와 같은 크기의 사진
      img.onload = () => paint()
      photo.current = img
    }
    paint()
  }, [paint])

  // 매 프레임 카메라를 계산해 무대(stage)의 변형과 CSS 변수만 바꾼다(React 다시 그리기 없음)
  useEffect(() => {
    let raf = 0
    const still = reduced()
    const frame = now => {
      const s = st.current
      const t = now / 1000
      const ov = overview(t, s.mouse, still, mobile)
      let cam = ov
      if (s.mode === 'going' || s.mode === 'back') {
        const dur = (s.mode === 'going' ? 1500 : 1300) / SPEED
        const k = Math.min(1, (now - s.start) / dur)
        cam = s.mode === 'going' ? blend(s.from, s.to, k) : blend(s.from, ov, k)
        if (k >= 1) {
          s.mode = s.mode === 'going' ? 'close' : 'overview'
          if (s.mode === 'overview') s.sel = -1
          setPhase(s.mode)
        }
      }
      if (s.mode === 'close' && s.to) cam = s.to
      s.cam = cam
      const el = stage.current
      const box = wrap.current
      const key = box ? `${cam.cx.toFixed(2)},${cam.cy.toFixed(2)},${cam.zoom.toFixed(4)},${cam.tilt.toFixed(2)},${cam.head.toFixed(2)},${box.clientWidth},${box.clientHeight},${s.sel},${s.dirty || 0},${Math.floor(now / 500)}` : ''
      const same = key === s.lastKey
      s.lastKey = key
      if (el && box && !same) {
        const W = box.clientWidth
        const H = box.clientHeight
        // 화면이 넓을수록 크게 보여 사진이 늘 화면 폭을 채운다(1440px 기준)
        const fit = mobile ? 1 : clamp(W / 1440, 0.85, 2.4)
        el.style.transform = `translate3d(${W / 2}px, ${H * (mobile ? 0.53 : 0.6)}px, 0) rotateX(${cam.tilt}deg) rotateZ(${cam.head}deg) scale(${(cam.zoom * fit) / U}) translate3d(${-cam.cx * U}px, ${-cam.cy * U}px, 0)`
        el.style.setProperty('--tilt', `${-cam.tilt}deg`)
        el.style.setProperty('--head', `${-cam.head}deg`)
        el.style.setProperty('--inv', String(1 / cam.zoom))
        el.style.setProperty('--t', String(t))
        // 구름은 다가갈수록 걷혀 고른 지역 불빛이 또렷해진다
        const cloud = mobile ? clamp((0.8 - cam.zoom) / 0.5, 0.08, 1) : clamp((1.25 - cam.zoom) / 0.7, 0.08, 1)
        el.style.setProperty('--cloud', String(cloud))
        // 고른 과목 이름: 불빛 한가운데. 글자가 포스터 칸이나 왼쪽 여백을 넘지 않게 왼쪽 빈 칸 안으로 묶는다
        if (focusRef.current && s.sel >= 0) {
          const core = box.querySelectorAll('.sky-city-core')[s.sel]
          const lc = litCenter(s.sel)
          if (core && lc) {
            core.style.left = `${lc.x * U}px`
            core.style.top = `${lc.y * U}px`
            const r = core.getBoundingClientRect()
            const Bx = box.getBoundingClientRect()
            const A = leftArea(Bx.width)
            const el = focusRef.current
            el.style.maxWidth = `${Math.round(A.width - 48)}px`
            const half = el.offsetWidth / 2
            const x = clamp(r.left - Bx.left, A.left + half, A.right - half)
            // Works 제목 아래 24px부터 화면 아래 24px까지만
            const tt = document.querySelector('.sky-works-title')
            const hh = el.offsetHeight / 2
            const top = Math.max(Bx.height * 0.3, (tt ? tt.getBoundingClientRect().bottom - Bx.top : 0) + 24 + hh)
            const y = clamp(r.top - Bx.top, top, Math.max(top, Bx.height - 24 - hh))
            el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -50%)`
          }
        }
        // 고른 지역의 이름표는 실제 불빛 가운데 위에 선다
        if (s.sel >= 0 && halos.current[s.sel]) {
          const lc2 = litCenter(s.sel)
          const sp = spots[s.sel]
          if (lc2 && sp) halos.current[s.sel].style.left = `${lc2.x * U}px`
        }
        // 이름표 자리: 불빛 번짐 상자의 화면 가운데
        const B = box.getBoundingClientRect()
        const pos = halos.current.map((h, i) => {
          const lab = labels.current[i]
          if (!h || !lab) return null
          const r = h.getBoundingClientRect()
          const w = lab.offsetWidth
          const hh = lab.offsetHeight
          return { i, lab, w, h: hh, x: r.left + r.width / 2 - B.left - w / 2, y: r.top - B.top - hh - 6 }
        }).filter(Boolean)
        // 겹치는 이름표는 위에서부터 차례로 아래로 비켜 선다(화면 안에서 4px 띄움)
        pos.forEach(p => { p.x = clamp(p.x, 4, W - p.w - 4) })
        pos.sort((p, q) => p.y - q.y)
        for (let k = 0; k < pos.length; k++) {
          const p = pos[k]
          for (let j = 0; j < k; j++) {
            const q = pos[j]
            if (p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h + 4 && q.y < p.y + p.h) p.y = q.y + q.h + 4
          }
          p.lab.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`
        }
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [mobile])

  // 마우스: 창밖을 보듯 시선이 살짝 따라온다
  const onMove = () => {}

  // Esc: 가까이 내려가 있으면 처음 화면으로(페이지 Esc보다 먼저 받는다)
  useEffect(() => {
    const key = e => {
      if (e.key !== 'Escape') return
      const m = st.current.mode
      if (m === 'close' || m === 'going') { e.preventDefault(); e.stopImmediatePropagation(); onSelect(null) }
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [onSelect])

  const focus = selIndex >= 0 ? spots[selIndex] : null
  const over = phase === 'overview'

  return (
    <div
      ref={wrap}
      className={`sky-city fixed inset-0 select-none overflow-hidden ${reveal ? 'is-revealed' : ''} ${ui ? 'is-ui' : ''}`}
      onPointerMove={onMove}
      onPointerLeave={() => { st.current.mouse = { x: 0, y: 0 } }}
      onClick={() => { if (!over && !mobile) onSelect(null) }}
      onTouchStart={e => { touchX.current = [e.touches[0].clientX, e.touches[0].clientY] }}
      onTouchEnd={e => {
        const t0 = touchX.current
        touchX.current = null
        if (!t0 || !mobile || selIndex < 0) return
        const dx = e.changedTouches[0].clientX - t0[0]
        const dy = e.changedTouches[0].clientY - t0[1]
        if (Math.abs(dx) > 50 && Math.abs(dy) < 40) onSelect(spots[(selIndex + (dx < 0 ? 1 : -1) + spots.length) % spots.length].subject.id)
      }}
    >
      <div className="sky-city-view absolute inset-0">
        <div ref={stage} className="sky-city-stage absolute left-0 top-0" style={{ width: GW * U, height: GH * U, '--u': U }}>
          {/* 바닥: 사진보다 훨씬 넓게 깔아 어떤 화면 폭에서도 땅 끝이 보이지 않게 하고, 먼 곳은 하늘로 스며든다 */}
          <span aria-hidden="true" className="sky-city-floor" style={{ left: -GW * 2 * U, top: -GH * 2.6 * U, width: (GW * 5 * U) / 10, height: (GH * 5.2 * U) / 10 }} />
          <canvas ref={ground} aria-hidden="true" className="sky-city-ground absolute inset-0 h-full w-full" />
          {/* 이름표 자리 계산용 표식(보이지 않음): 불빛 지역 위쪽 가장자리 */}
          {spots.map((s, i) => (
            <span key={`a${s.subject.id}`} ref={el => { halos.current[i] = el }} aria-hidden="true" className="sky-city-anchor" style={{ left: s.x * U, top: (s.y - s.R * 0.7) * U }} />
          ))}
          {/* 불빛 한가운데 표식(보이지 않음): 고른 과목 이름 자리 */}
          {spots.map((s, i) => (
            <span key={`c${s.subject.id}`} aria-hidden="true" className="sky-city-core" style={{ position: 'absolute', left: s.x * U, top: s.y * U, width: 1, height: 1 }} />
          ))}
          {/* 빛나는 지역 자체도 누를 수 있다 */}
          {spots.map((s, i) => (
            <span
              key={`h${s.subject.id}`}
              aria-hidden="true"
              className={`sky-city-hit ${over || (mobile && phase === 'close') ? '' : 'is-off'}`}
              style={{ left: s.x * U, top: s.y * U, width: s.R * 1.7 * U, height: s.R * 1.7 * U }}
              onClick={e => { e.stopPropagation(); onSelect(s.subject.id) }}
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover(h => (h === i ? null : h))}
            />
          ))}
          {/* 구름: 땅보다 위(카메라 쪽)에 떠 있다 */}
          {(mobile ? clouds.slice(0, 5) : clouds).map(c => (
            <img
              key={c.i}
              src={mobile ? '/earth/cloud-night-512.webp' : '/earth/cloud-night.webp'}
              alt=""
              aria-hidden="true"
              draggable="false"
              className="sky-city-cloud"
              style={{ left: c.x * U, top: c.y * U, width: c.s * U, height: c.s * U, '--z': `${c.z}px`, '--r': `${c.r}deg`, '--o': c.o, '--v': c.v }}
            />
          ))}
        </div>
      </div>
      {/* 과목 이름표: 땅의 불빛 자리를 따라 화면 위에 똑바로 선다 */}
      <div className={`pointer-events-none absolute inset-0 ${mobile && phase === 'close' ? 'sky-city-labels-top' : ''}`} aria-label="과목">
        {spots.map((s, i) => (
          <button
            key={s.subject.id}
            ref={el => { labels.current[i] = el }}
            type="button"
            aria-label={`${s.subject.name}, 작품 ${s.works.length}점`}
            onClick={e => { e.stopPropagation(); onSelect(s.subject.id) }}
            onPointerEnter={() => setHover(i)}
            onPointerLeave={() => setHover(h => (h === i ? null : h))}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(h => (h === i ? null : h))}
            className={`sky-city-label ${hover === i || selIndex === i ? 'is-on' : ''} ${over || (mobile && phase === 'close') ? '' : 'is-hidden'} ${mobile && phase === 'close' && selIndex !== i ? 'is-dim' : ''}`}
          >
            <span className="sky-city-name">{s.subject.name}</span>
          </button>
        ))}
      </div>

      {focus && phase === 'close' && (
        <p ref={focusRef} aria-hidden="true" className="sky-city-focus">{subjectLines(focus.subject.name)}</p>
      )}
      {/* 고른 과목: 화면 전체에 경계 없이 서서히 어두워지는 막을 깔고 그 위에 포스터 격자 */}
      <div aria-hidden="true" className={`sky-city-shade ${focus && (phase === 'close' || phase === 'going') ? 'is-on' : ''}`} />
      {focus && phase === 'close' && (
        <div className="sky-city-panel absolute flex flex-col" onClick={e => e.stopPropagation()}>
          {/* 휴대폰: 과목 이름 옆에 전체 과목으로 돌아가는 버튼 */}
          <div className="sky-city-panel-head">
            <h2 className="sky-city-panel-name t-heading text-paper">{focus.subject.name}</h2>
            <button type="button" className="sky-city-back glass btn-soft t-small text-paper" onClick={() => onSelect(null)}>
              전체 과목
            </button>
          </div>
          <ul className="sky-city-grid no-scrollbar mt-s5 grid flex-1 content-start gap-x-s4 gap-y-s5 overflow-y-auto pb-s6" aria-label={`${focus.subject.name} 작품`}>
            {focus.works.map((w, i) => (
              <li key={w.id} className="sky-city-poster" style={{ '--i': i }}>
                <a href={`/works/${w.id}`} onClick={e => { e.preventDefault(); flyTo(`/works/${w.id}`) }} className="lift group block">
                  <span className="block overflow-hidden rounded shadow-e3" style={{ aspectRatio: '1 / 1.414' }}>
                    <img src={thumbOf(posterOf(w))} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]" />
                  </span>
                  <span className="sky-city-title t-small mt-s2 block text-paper lines-4"><TitleText title={w.title} /></span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
