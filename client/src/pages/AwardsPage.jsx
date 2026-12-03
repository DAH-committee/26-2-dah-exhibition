import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Page from '../components/Page'
import WorkCard from '../components/works/WorkCard'
import TitleText from '../components/works/TitleText'
import { useExhibition } from '../data/useExhibition'
import { awardsApi, tokenStore } from '../data/source'
import { UNAUTHORIZED_EVENT } from '../data/token'
import { saveReturn, readReturn, clearReturn } from '../nav/returnTo'

// 시상 결과는 서버에서 실시간으로 받는다(작품과 포스터는 정적 데이터).
// 비밀번호를 넣으면 시상식 진행 화면: 자리마다 과목을 고르고 작품을 고르면 바로 등록되고 포스터와 작품 링크가 뜬다.
// 과목당 1개, 자율과 디지털 디자인 2는 2개까지(서버의 courseLimits와 같음).
const POLL_MS = 10 * 1000
const EMPTY = { excellenceSlots: 0, courseLimits: {}, grand: null, excellence: [] }

export default function AwardsPage() {
  const { works, subjects } = useExhibition()
  const [awards, setAwards] = useState(null)
  const [editing, setEditing] = useState(() => Boolean(tokenStore.get()))
  const [error, setError] = useState('')
  const busy = useRef(false)

  const load = useCallback(async () => {
    if (busy.current) return
    try {
      setAwards(await awardsApi.get())
    } catch {
      /* 다음 주기에 다시 시도 */
    }
  }, [])

  useEffect(() => {
    load()
    const t = setInterval(() => { if (document.visibilityState === 'visible') load() }, POLL_MS)
    const onVis = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', onVis)
    const onUnauth = () => { tokenStore.clear(); setEditing(false) }
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauth)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); window.removeEventListener(UNAUTHORIZED_EVENT, onUnauth) }
  }, [load])

  // 작품 상세에서 돌아오면 떠날 때의 스크롤 위치로 되돌린다(결과가 늦게 그려지므로 높이가 찰 때까지 잠깐 기다림)
  useEffect(() => {
    const ret = readReturn()
    if (!ret || ret.path !== '/awards') return
    if (!ret.scroll) { clearReturn(); return }
    // 장면 전환 중에는 스크롤이 막혀 있으므로 위치가 실제로 자리 잡을 때까지 반복해서 맞춘다(최대 8초)
    let tries = 0
    let held = 0
    const t = setInterval(() => {
      tries += 1
      const scroller = document.getElementById('scroller')
      if (scroller) {
        const target = Math.min(ret.scroll, scroller.scrollHeight - scroller.clientHeight)
        if (Math.abs(scroller.scrollTop - target) > 2) { scroller.scrollTo(0, target); held = 0 } else held += 1
      }
      if (held >= 8 || tries > 80) { clearInterval(t); const now = readReturn(); if (now && now.workId === ret.workId && now.scroll === ret.scroll) clearReturn() }
    }, 100)
    return () => clearInterval(t)
  }, [])
  const rememberOpen = e => {
    const link = e.target.closest?.('a[href^="/works/"]')
    if (link) saveReturn('/awards', link.getAttribute('href').split('/')[2])
  }

  const a = awards ?? EMPTY
  const byId = useMemo(() => new Map(works.map(w => [w.id, w])), [works])
  const grand = a.grand ? byId.get(a.grand.workId) : null
  const excellence = a.excellence.map(x => (x ? byId.get(x.workId) : null)).filter(Boolean)
  const announced = Boolean(grand || excellence.length)

  const run = async fn => {
    busy.current = true
    setError('')
    try {
      setAwards(await fn())
    } catch (e) {
      setError(e?.message || '저장하지 못했습니다')
      load()
    } finally {
      busy.current = false
    }
  }

  return (
    <Page title="Awards" className="pb-s10">
      <div onClickCapture={rememberOpen} className="page-x flex min-h-[100svh] flex-col justify-center gap-s7 py-[calc(var(--top-bar)+24px)]">
        <h1 className="t-page-title fg">Awards</h1>
        {editing ? (
          <AwardEditor
            awards={a}
            works={works}
            subjects={subjects}
            byId={byId}
            error={error}
            onSet={(rank, slot, workId) => run(() => awardsApi.set({ rank, slot, workId }))}
            onRemove={id => run(() => awardsApi.remove(id))}
            onSlots={n => run(async () => { await awardsApi.setSlots(n); return awardsApi.get() })}
            onLock={() => { tokenStore.clear(); setEditing(false) }}
          />
        ) : announced ? (
          <>
            {grand && (
              <section className="flex flex-col gap-s4">
                <h2 className="t-heading fg">최우수상</h2>
                <ul className="grid grid-cols-2 gap-s4 md:grid-cols-4 xl:grid-cols-5"><WorkCard work={grand} /></ul>
              </section>
            )}
            {excellence.length > 0 && (
              <section className="flex flex-col gap-s4">
                <h2 className="t-heading fg">우수상</h2>
                <ul className="grid grid-cols-2 gap-s4 md:grid-cols-4 xl:grid-cols-5">{excellence.map(w => <WorkCard key={w.id} work={w} />)}</ul>
              </section>
            )}
          </>
        ) : (
          <div className="glass grid max-w-[880px] grid-cols-1 gap-s6 p-s6 md:grid-cols-[1fr_auto] md:items-end md:p-s7">
            <div className="flex flex-col gap-s3">
              <p className="t-label fg-soft">전시회 시상식 실시간 공개</p>
              <p className="t-case-title fg">12.03 18:00</p>
            </div>
            <dl className="flex gap-s7">
              <div className="flex flex-col gap-s1">
                <dt className="t-label fg-soft">최우수상</dt>
                <dd className="t-date fg">1</dd>
              </div>
              <div className="flex flex-col gap-s1">
                <dt className="t-label fg-soft">우수상</dt>
                <dd className="t-date fg">{awards ? a.excellenceSlots : 13}</dd>
              </div>
            </dl>
          </div>
        )}
        {!editing && <PinForm onOk={() => setEditing(true)} />}
      </div>
    </Page>
  )
}

function PinForm({ onOk }) {
  const [pin, setPin] = useState('')
  const [msg, setMsg] = useState('')
  const [sending, setSending] = useState(false)
  const submit = async e => {
    e.preventDefault()
    if (!pin.trim() || sending) return
    setSending(true)
    setMsg('')
    try {
      const r = await awardsApi.pin(pin.trim())
      tokenStore.set(r.token, r.user)
      setPin('')
      onOk()
    } catch (err) {
      setMsg(err?.message || '확인하지 못했습니다')
    } finally {
      setSending(false)
    }
  }
  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-s2 self-start">
      <input
        type="password"
        inputMode="numeric"
        autoComplete="off"
        value={pin}
        onChange={e => setPin(e.target.value)}
        placeholder="비밀번호"
        aria-label="시상 진행 비밀번호"
        className="glass t-small fg w-[132px] rounded px-s3 py-s2 outline-none placeholder:text-current placeholder:opacity-50"
      />
      <button type="submit" className="glass btn-soft t-small fg" disabled={sending}>{sending ? '확인 중' : '확인'}</button>
      {msg && <span className="t-small fg-soft">{msg}</span>}
    </form>
  )
}

function AwardEditor({ awards, works, subjects, byId, error, onSet, onRemove, onSlots, onLock }) {
  const limits = awards.courseLimits || {}
  const limitOf = id => Number(limits[id]) || 1
  const taken = [awards.grand, ...awards.excellence].filter(Boolean)
  const used = new Set(taken.map(x => x.workId))
  const countBy = taken.reduce((m, x) => {
    const w = byId.get(x.workId)
    const s = w?.subjectId ?? x.subjectId
    m.set(s, (m.get(s) || 0) + 1)
    return m
  }, new Map())
  const open = subjects.filter(s => works.some(w => w.subjectId === s.id && !used.has(w.id)) && (countBy.get(s.id) || 0) < limitOf(s.id))
  const slotProps = { works, byId, used, open, limitOf, countBy }

  return (
    <div className="flex flex-col gap-s7">
      <div className="flex flex-wrap items-center gap-s3">
        <p className="t-label fg-soft">시상 진행 중</p>
        <div className="flex items-center gap-s2">
          <span className="t-small fg">우수상 {awards.excellenceSlots}자리</span>
          <button type="button" className="glass btn-soft t-small fg" onClick={() => onSlots(Math.max(0, awards.excellenceSlots - 1))} aria-label="우수상 자리 줄이기">−</button>
          <button type="button" className="glass btn-soft t-small fg" onClick={() => onSlots(awards.excellenceSlots + 1)} aria-label="우수상 자리 늘리기">+</button>
        </div>
        <button type="button" className="glass btn-soft t-small fg" onClick={onLock}>진행 끝내기</button>
        {error && <span className="t-small fg">{error}</span>}
      </div>
      <section className="flex flex-col gap-s4">
        <h2 className="t-heading fg">최우수상</h2>
        <ul className="grid grid-cols-2 gap-s4 md:grid-cols-4 xl:grid-cols-5">
          <Slot item={awards.grand} onPick={id => onSet('grand', 0, id)} onRemove={onRemove} {...slotProps} />
        </ul>
      </section>
      <section className="flex flex-col gap-s4">
        <h2 className="t-heading fg">우수상</h2>
        <ul className="grid grid-cols-2 gap-s4 md:grid-cols-4 xl:grid-cols-5">
          {awards.excellence.map((item, i) => (
            <Slot key={item ? `w${item.workId}` : `e${i}`} item={item} onPick={id => onSet('excellence', i, id)} onRemove={onRemove} {...slotProps} />
          ))}
        </ul>
      </section>
    </div>
  )
}

function Slot({ item, works, byId, used, open, onPick, onRemove }) {
  const [subject, setSubject] = useState('')
  if (item) {
    const w = byId.get(item.workId)
    return (
      <li className="flex flex-col gap-s2">
        <ul className="contents">{w ? <WorkCard work={w} /> : <li className="glass t-small fg-soft p-s4">작품 {item.workId}</li>}</ul>
        <button type="button" className="glass btn-soft t-small fg self-start" onClick={() => onRemove(item.id)}>취소</button>
      </li>
    )
  }
  const subjectOk = open.some(s => s.id === subject)
  const choices = subjectOk ? works.filter(w => w.subjectId === subject && !used.has(w.id)).sort((x, y) => x.title.localeCompare(y.title, 'ko')) : []
  return (
    <li className="glass flex flex-col gap-s3 p-s3">
      <div className="flex flex-col justify-center gap-s3 rounded bg-night/30 p-s3" style={{ aspectRatio: '1 / 1.414' }}>
        <Picker
          label="과목"
          value={subjectOk ? subject : ''}
          options={open.map(s => ({ value: s.id, label: s.name }))}
          onChange={setSubject}
        />
        <Picker
          label="작품"
          value=""
          disabled={!subjectOk}
          options={choices.map(w => ({ value: w.id, label: w.title, title: w.title }))}
          onChange={id => { onPick(id); setSubject('') }}
        />
      </div>
    </li>
  )
}

// 작품 이름만 보여 준다(팀명 없음). 한국어 구절 단위로 줄을 바꾸고(낱말 중간에서 끊지 않음),
// 긴 제목은 글자 크기를 11px까지 줄이고 3줄까지만 보여 준다. 짧은 제목은 14px 그대로.
function OptionTitle({ title }) {
  const len = title.replace(/\s/g, '').length
  const size = Math.max(11, Math.min(14, 14 - Math.max(0, len - 16) * 0.1))
  return (
    <span
      className="block w-full"
      style={{
        fontSize: `${size}px`, lineHeight: 1.4, wordBreak: 'keep-all', overflowWrap: 'normal',
        display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 3, overflow: 'hidden',
      }}
      title={title}
    >
      <TitleText title={title} />
    </span>
  )
}

// 시스템 드롭다운 대신 쓰는 목록 선택.
// 목록은 body 맨 위 층에 불투명하게 띄워 옆 칸 카드에 가려지거나 비치지 않게 한다.
function Picker({ label, value, options, onChange, disabled }) {
  const [openList, setOpenList] = useState(false)
  const [box, setBox] = useState(null)
  const btnRef = useRef(null)
  const listRef = useRef(null)

  const place = useCallback(() => {
    const r = btnRef.current?.getBoundingClientRect()
    if (!r) return
    const room = window.innerHeight - r.bottom - 12
    const up = room < 220 && r.top > room
    const maxH = Math.min(320, Math.max(160, (up ? r.top : room) - 12))
    setBox({ left: r.left, width: r.width, top: up ? undefined : r.bottom + 6, bottom: up ? window.innerHeight - r.top + 6 : undefined, maxH })
  }, [])

  useLayoutEffect(() => { if (openList) place() }, [openList, place])

  useEffect(() => {
    if (!openList) return undefined
    const close = e => {
      if (btnRef.current?.contains(e.target) || listRef.current?.contains(e.target)) return
      setOpenList(false)
    }
    // 사이트 전체의 Esc(한 단계 위로 이동)보다 먼저 받아 목록만 닫는다
    const esc = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); setOpenList(false) } }
    const onMove = () => place()
    document.addEventListener('pointerdown', close)
    window.addEventListener('keydown', esc, true)
    window.addEventListener('resize', onMove)
    window.addEventListener('scroll', onMove, true)
    return () => {
      document.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', esc, true)
      window.removeEventListener('resize', onMove)
      window.removeEventListener('scroll', onMove, true)
    }
  }, [openList, place])

  const current = options.find(o => o.value === value)
  return (
    <div className="relative">
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpenList(v => !v)}
        className={`glass t-small fg flex w-full items-center justify-between gap-s2 rounded px-s3 py-s2 text-left ${disabled ? 'opacity-40' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={openList}
      >
        <span className="lines-1">{current ? current.label : `${label} 선택`}</span>
        <span aria-hidden="true" className="fg-soft">{openList ? '▴' : '▾'}</span>
      </button>
      {openList && box && createPortal(
        <ul
          ref={listRef}
          role="listbox"
          className="t-small overflow-auto rounded p-s1"
          style={{
            position: 'fixed', zIndex: 1000, left: box.left, width: box.width, top: box.top, bottom: box.bottom, maxHeight: box.maxH,
            background: '#F7F8FB', color: '#141826', boxShadow: '0 12px 32px rgba(10, 14, 30, 0.28), 0 2px 6px rgba(10, 14, 30, 0.16)',
          }}
        >
          {options.length === 0 && <li className="px-s3 py-s2" style={{ color: '#5B6275' }}>고를 수 있는 항목 없음</li>}
          {options.map((o, i) => (
            <li key={o.value} style={i < options.length - 1 ? { borderBottom: '2px solid #B4BBCC' } : undefined}>
              <button
                type="button"
                role="option"
                aria-selected={o.value === value}
                onClick={() => { setOpenList(false); onChange(o.value) }}
                className="flex w-full flex-col items-start rounded px-s3 py-[10px] text-left hover:bg-[#E6E9F2]"
              >
                {o.title ? <OptionTitle title={o.title} /> : <span>{o.label}</span>}
              </button>
            </li>
          ))}
        </ul>,
        document.body,
      )}
    </div>
  )
}
