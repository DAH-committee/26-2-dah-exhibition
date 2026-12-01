import Page from '../components/Page'

// 2026-2 공모전 두 곳. 1학기 Contest 화면처럼 공모전 이름, 최우수작 그림, 공모전 사이트 버튼만 둔다
const CONTESTS = [
  {
    id: 'exlibris',
    title: '장서표 디자인 공모전',
    image: { src: '/about/bookplate-donghae-best.png', width: 420, height: 596, alt: '장서표 디자인 공모전 최우수상 「동해를 읽다」, 여동규' },
    link: 'https://dah-bookplate-design-contest.vercel.app/bookplate_contest_26-2.html',
  },
  {
    id: 'poster',
    title: '전시회 포스터 공모전',
    image: { src: '/about/poster-one-star-per-house.jpg', width: 1414, height: 2000, alt: '전시회 포스터 공모전 최우수상 「One Star per House」, 주현호' },
    link: 'https://beyond-the-known-dah.vercel.app/',
  },
]

// 포스터를 누르면 크게 보기 대신 그 공모전 사이트로 간다. 제목 크기는 그대로 두고 포스터 높이를 화면 높이에 맞춰 스크롤 없이 한 화면에 들어오게 한다
export default function ContestPage() {
  return (
    <Page title="Contest" className="pb-s6">
      <div className="page-x pt-[calc(var(--top-bar)+8px)] md:pt-[calc(var(--top-bar)+16px)]">
        <h1 className="t-page-title fg">Contest</h1>
        <ul className="contest-list mt-s6 grid grid-cols-1 gap-s8 md:grid-cols-2 md:gap-x-s7">
          {CONTESTS.map(c => (
            <li key={c.id} className="flex flex-col items-center gap-s4 text-center">
              <h2 className="t-heading fg">{c.title}</h2>
              <a
                href={c.link}
                target="_blank"
                rel="noreferrer"
                className="contest-poster glass lift block p-s2"
                aria-label={`${c.title} 사이트로 이동`}
              >
                <img
                  src={c.image.src}
                  alt={c.image.alt}
                  width={c.image.width}
                  height={c.image.height}
                  className="h-full w-full rounded"
                  style={{ objectFit: 'cover' }}
                />
              </a>
              <a href={c.link} target="_blank" rel="noreferrer" className="glass btn-soft t-small fg">
                공모전 보러가기
              </a>
            </li>
          ))}
        </ul>
      </div>
    </Page>
  )
}
