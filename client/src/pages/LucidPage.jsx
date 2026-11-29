import { useState } from 'react'
import Page from '../components/Page'
import { intro, committee, history } from '../data/lucid'

// 상자 없이 글과 사람 이름으로만 구성한다. 같은 위계의 글은 같은 크기(t-body)로 맞춘다
export default function LucidPage() {
  const [open, setOpen] = useState(false)
  return (
    <Page title="LUCID" className="pb-s10">
      <div className="page-x grid grid-cols-1 gap-s8 pt-[calc(var(--top-bar)+8px)] md:grid-cols-12 md:gap-x-s5 md:pt-[calc(var(--top-bar)+16px)]">
        <div className="flex flex-col gap-s5 md:col-span-6">
          <h1 className="t-page-title fg">Lucid</h1>
          {intro.map(p => <p key={p} className="t-body fg max-w-text">{p}</p>)}
        </div>
        <section className="flex flex-col gap-s5 md:col-span-5 md:col-start-8 md:pt-s9" aria-label="2026 제1대 운영위원회">
          <h2 className="t-heading fg">2026 제1대 운영위원회 LUCID</h2>
          <dl className="grid grid-cols-[80px_1fr] gap-x-s5 gap-y-s3">
            {committee.map(c => (
              <div key={c.role} className="contents">
                <dt className="t-label fg-soft pt-[4px]">{c.role}</dt>
                <dd className="t-body fg">{c.members.join(', ')}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      {/* 역대 학생회: 처음에는 접어 두고 누르면 펼친다 */}
      <section className="page-x mt-s9" aria-label="역대 학생회">
        <button
          type="button"
          className="lucid-fold t-heading fg"
          aria-expanded={open}
          aria-controls="lucid-history"
          onClick={() => setOpen(v => !v)}
        >
          역대 학생회
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" className="lucid-fold-icon"><path d="M3.5 6l4.5 4.5L12.5 6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <div id="lucid-history" className={`lucid-fold-body ${open ? 'is-open' : ''}`} {...(open ? {} : { inert: '' })}>
          <div className="overflow-hidden">
            <ol className="grid grid-cols-1 gap-x-s7 gap-y-s3 pt-s5 md:grid-cols-2">
              {history.map(h => (
                <li key={`${h.year}-${h.name}`} className="grid grid-cols-[56px_1fr] gap-x-s4">
                  <span className="t-num fg-soft pt-[2px]">{h.year}</span>
                  <span className="t-body fg">
                    {h.name}
                    <span className="fg-soft">{'\u2003'}{h.members.join(', ')}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </Page>
  )
}
