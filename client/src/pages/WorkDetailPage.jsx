import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useParams } from 'react-router-dom'
import Page from '../components/Page'
import SkyLink from '../components/SkyLink'
import Lightbox from '../components/Lightbox'
import { kr } from '../utils'
import TitleText from '../components/works/TitleText'
import { useExhibition } from '../data/useExhibition'

// 제목 아래 한 줄: 개인 작품은 이름, 팀 작품은 팀명
const byline = w => (w.members.length > 1 ? w.author : w.members[0]?.name || w.author) || ''

// 작품 이미지. 한 장이면 그대로, 여러 장이면 한 장씩 넘겨 본다(버튼, 좌우 방향키, 밀어서 넘기기).
// 틀은 이미지 크기에 딱 맞춰 둘레에 빈 여백이 생기지 않게 한다
function Carousel({ pages, title, onZoom, paused }) {
  const [at, setAt] = useState(0)
  const [hold, setHold] = useState(false)
  const touch = useRef(null)
  const many = pages.length > 1
  const go = useCallback(d => setAt(i => (i + d + pages.length) % pages.length), [pages.length])
  useEffect(() => setAt(0), [pages])
  // 4초마다 다음 장으로. 마우스를 올리거나 버튼에 초점이 있거나 크게 보기 중이면 멈춘다. 움직임 줄이기 설정이면 자동으로 넘기지 않는다
  useEffect(() => {
    if (!many || hold || paused) return undefined
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const t = setInterval(() => { if (document.visibilityState === 'visible') go(1) }, 4000)
    return () => clearInterval(t)
  }, [many, hold, paused, go, at])
  useEffect(() => {
    if (!many) return undefined
    const key = e => {
      if (e.target.closest?.('input, textarea')) return
      if (e.key === 'ArrowLeft') go(-1)
      if (e.key === 'ArrowRight') go(1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [many, go])
  if (!pages.length) return null
  const src = pages[at]
  return (
    <figure
      className="flex flex-col items-center gap-s4"
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={() => setHold(false)}
    >
      <button
        type="button"
        onClick={() => onZoom(src)}
        onTouchStart={e => { touch.current = e.touches[0].clientX; setHold(true) }}
        onTouchEnd={e => {
          setHold(false)
          if (touch.current == null || !many) return
          const dx = e.changedTouches[0].clientX - touch.current
          touch.current = null
          if (Math.abs(dx) > 40) { e.preventDefault(); go(dx < 0 ? 1 : -1) }
        }}
        className="block w-fit max-w-full overflow-hidden rounded shadow-e2"
        aria-label={`${title} 이미지 ${at + 1} 크게 보기`}
      >
        <img
          key={src}
          src={src}
          alt={`${title} 이미지 ${at + 1}`}
          decoding="async"
          className="fade-in block h-auto max-h-[calc(100svh-var(--top-bar)-120px)] w-auto max-w-full"
        />
      </button>
      {many && (
        <figcaption className="flex items-center justify-center gap-s3">
          <button type="button" onClick={() => go(-1)} className="glass btn-soft fg !px-[10px]" aria-label="이전 이미지"><ChevronLeft size={18} aria-hidden="true" /></button>
          <span className="t-num fg-soft min-w-[52px] text-center" aria-live="polite">{at + 1} / {pages.length}</span>
          <button type="button" onClick={() => go(1)} className="glass btn-soft fg !px-[10px]" aria-label="다음 이미지"><ChevronRight size={18} aria-hidden="true" /></button>
        </figcaption>
      )}
    </figure>
  )
}

// 버튼 수에 맞춰 칸을 나눠 마지막 줄에 버튼 하나만 남지 않게 한다(4개는 2칸씩 두 줄)
const linkCols = n => (n >= 4 ? 'grid-cols-2' : n === 3 ? 'grid-cols-3' : n === 2 ? 'grid-cols-2' : 'grid-cols-1 w-fit')

export default function WorkDetailPage() {
  const { id } = useParams()
  const { works, loaded } = useExhibition()
  const [zoom, setZoom] = useState(null)
  const close = useCallback(() => setZoom(null), [])
  const index = works.findIndex(w => w.id === id)
  const work = works[index]

  if (!loaded) return <Page title="Works" />
  if (!work) {
    return (
      <Page title="Works" className="page-x flex min-h-[100svh] flex-col justify-center gap-s5">
        <h1 className="t-page-title fg">Works</h1>
        <p className="t-body fg">존재하지 않는 작품</p>
        <SkyLink to="/works" className="t-nav fg text-link w-max">작품 목록</SkyLink>
      </Page>
    )
  }

  const pages = work.pages

  return (
    <Page title={work.title} className="pb-s10">
      {/* 들어오자마자 제목과 이미지가 함께 보인다. 왼쪽 단에 명조 제목과 정보, 오른쪽 단에 작품 이미지(여러 장이면 넘겨 보기) */}
      <section className="page-x grid grid-cols-1 gap-s6 pt-[calc(var(--top-bar)+8px)] lg:grid-cols-12 lg:gap-x-s6 lg:pt-[calc(var(--top-bar)+16px)]">
        <div className="lg:order-2 lg:col-span-7">
          <Carousel pages={pages} title={work.title} onZoom={setZoom} paused={!!zoom} />
        </div>
        <div className="flex flex-col lg:order-1 lg:col-span-5 lg:sticky lg:top-[calc(var(--top-bar)+16px)] lg:self-start">
          <h1 className={`t-work-title fg balance ${work.title.length > 40 ? "work-title-long" : ""}`}><TitleText title={work.title} /></h1>
          {byline(work) && <p className="t-subtitle fg-soft mt-s2 md:mt-s3">{kr(byline(work))}</p>}
          {work.description && <p className="t-body fg balance mt-s5 md:mt-s6">{kr(work.description)}</p>}
          {/* 프로토타입 버튼은 설명 바로 아래: 팀원이 많아도 첫 화면에서 보인다 */}
          {work.links.length > 0 && (
            <div className="mt-s5 md:mt-s6 flex flex-col gap-s3">
              <p className="t-label fg-soft">프로토타입</p>
              <div className={`grid gap-s2 ${linkCols(work.links.length)}`}>
                {work.links.map(l => (
                  <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="glass btn-soft t-small fg justify-center text-center">
                    {l.label}
                  </a>
                ))}
              </div>
            </div>
          )}
          <dl className="mt-s5 md:mt-s6 grid grid-cols-[72px_1fr] gap-x-s4 gap-y-s3">
            <dt className="t-label fg-soft pt-[5px]">과목</dt>
            <dd className="t-body fg">{work.subjectName}</dd>
            {work.members.length > 1 && work.author && (
              <>
                <dt className="t-label fg-soft pt-[5px]">팀</dt>
                <dd className="t-body fg">{work.author}</dd>
              </>
            )}
            <dt className="t-label fg-soft pt-[5px]">{work.members.length > 1 ? '팀원' : '이름'}</dt>
            {/* 팀원이 5명 이상이면 두 칸으로 나눈다(이름과 학번 한 줄, 전공 아래 줄) */}
            {work.members.length >= 5 ? (
              <dd className="grid grid-cols-1 gap-x-s6 gap-y-s3 md:grid-cols-2">
                {work.members.map(m => (
                  <span key={`${m.name}${m.studentId}`} className="flex flex-col">
                    <span className="flex flex-wrap items-baseline gap-x-s2">
                      <span className="t-body fg">{m.name}</span>
                      {m.studentId && <span className="t-small fg-soft">{m.studentId}</span>}
                    </span>
                    {m.major && <span className="t-small fg-soft whitespace-nowrap">{m.major}</span>}
                  </span>
                ))}
              </dd>
            ) : (
              <dd className="flex flex-col gap-s2">
                {work.members.map(m => (
                  <span key={`${m.name}${m.studentId}`} className="flex flex-wrap items-baseline gap-x-s3">
                    <span className="t-body fg">{m.name}</span>
                    {m.studentId && <span className="t-small fg-soft">{m.studentId}</span>}
                    {m.major && <span className="t-small fg-soft">{m.major}</span>}
                  </span>
                ))}
              </dd>
            )}
          </dl>
        </div>
      </section>

      <Lightbox src={zoom} alt={work.title} onClose={close} />
    </Page>
  )
}
