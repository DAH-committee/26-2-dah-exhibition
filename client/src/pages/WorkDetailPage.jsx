import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useParams } from 'react-router-dom'
import Page from '../components/Page'
import SkyLink from '../components/SkyLink'
import Lightbox from '../components/Lightbox'
import { useExhibition } from '../data/useExhibition'

// 제목 아래 한 줄: 개인 작품은 이름, 팀 작품은 팀명
const byline = w => (w.members.length > 1 ? w.author : w.members[0]?.name || w.author) || ''

// 작품 이미지. 한 장이면 그대로, 여러 장이면 한 장씩 넘겨 본다(버튼, 좌우 방향키, 밀어서 넘기기).
// 틀은 이미지 크기에 딱 맞춰 둘레에 빈 여백이 생기지 않게 한다
function Carousel({ pages, title, onZoom }) {
  const [at, setAt] = useState(0)
  const touch = useRef(null)
  const many = pages.length > 1
  const go = useCallback(d => setAt(i => (i + d + pages.length) % pages.length), [pages.length])
  useEffect(() => setAt(0), [pages])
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
    <figure className="flex flex-col items-center gap-s3 md:items-start">
      <button
        type="button"
        onClick={() => onZoom(src)}
        onTouchStart={e => { touch.current = e.touches[0].clientX }}
        onTouchEnd={e => {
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
        <figcaption className="flex items-center gap-s2">
          <button type="button" onClick={() => go(-1)} className="glass btn-soft fg !px-[10px]" aria-label="이전 이미지"><ChevronLeft size={18} aria-hidden="true" /></button>
          <span className="t-num fg-soft min-w-[52px] text-center" aria-live="polite">{at + 1} / {pages.length}</span>
          <button type="button" onClick={() => go(1)} className="glass btn-soft fg !px-[10px]" aria-label="다음 이미지"><ChevronRight size={18} aria-hidden="true" /></button>
        </figcaption>
      )}
    </figure>
  )
}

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
      {/* 1학기처럼 들어오자마자 포스터와 정보를 함께 보여 준다. 왼쪽 단에 포스터와 나머지 이미지, 오른쪽 단에 제목과 정보 */}
      <section className="page-x grid grid-cols-1 gap-s6 pt-[calc(var(--top-bar)+8px)] md:grid-cols-12 md:gap-x-s6 md:pt-[calc(var(--top-bar)+16px)]">
        <div className="md:col-span-7">
          <Carousel pages={pages} title={work.title} onZoom={setZoom} />
        </div>
        <div className="flex flex-col gap-s5 md:col-span-5 md:sticky md:top-[calc(var(--top-bar)+16px)] md:self-start">
          <div className="flex flex-col gap-s2">
            <h1 className="t-work-title fg balance">{work.title}</h1>
            {byline(work) && <p className="t-subtitle fg-soft">{byline(work)}</p>}
          </div>
          {work.description && <p className="t-body fg">{work.description}</p>}
          <dl className="grid grid-cols-[72px_1fr] gap-x-s4 gap-y-s2">
            <dt className="t-label fg-soft pt-[3px]">과목</dt>
            <dd className="t-body fg">{work.subjectName}</dd>
            {work.members.length > 1 && work.author && (
              <>
                <dt className="t-label fg-soft pt-[3px]">팀</dt>
                <dd className="t-body fg">{work.author}</dd>
              </>
            )}
            <dt className="t-label fg-soft pt-[3px]">{work.members.length > 1 ? '팀원' : '이름'}</dt>
            <dd className="flex flex-col gap-s2">
              {work.members.map(m => (
                <span key={`${m.name}${m.studentId}`} className="flex flex-wrap items-baseline gap-x-s3">
                  <span className="t-body fg">{m.name}</span>
                  {m.studentId && <span className="t-small fg-soft">{m.studentId}</span>}
                  {m.major && <span className="t-small fg-soft">{m.major}</span>}
                </span>
              ))}
            </dd>
            {work.links.length > 0 && (
              <>
                <dt className="t-label fg-soft pt-[12px]">프로토타입</dt>
                <dd className="flex flex-wrap gap-s2">
                  {work.links.map(l => (
                    <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="glass btn-soft t-small fg">
                      {l.label}
                    </a>
                  ))}
                </dd>
              </>
            )}
          </dl>
        </div>
      </section>

      <nav className="page-x mt-s8" aria-label="작품 이동">
        <button type="button" className="t-label fg py-s2" onClick={() => document.getElementById('scroller')?.scrollTo({ top: 0, behavior: 'smooth' })}>BACK TO TOP</button>
      </nav>
      <Lightbox src={zoom} alt={work.title} onClose={close} />
    </Page>
  )
}
