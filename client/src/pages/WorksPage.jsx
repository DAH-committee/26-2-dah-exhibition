import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import Page from '../components/Page'
import SkyCity from '../components/works/SkyCity'
import { useExhibition } from '../data/useExhibition'

// 작품 목록: 높은 밤하늘에서 내려다본 도시. 과목마다 지역 하나, 작품이 많을수록 불빛이 넓게 살아난다.
// 고른 과목은 주소(?subject=)에 남겨 작품 상세에서 돌아오면 그 과목이 열린 채로 보인다
export default function WorksPage() {
  const { works, subjects, loaded } = useExhibition()
  const [params, setParams] = useSearchParams()
  const subject = params.get('subject')

  const groups = useMemo(
    () => subjects.map(s => ({ subject: s, works: works.filter(w => w.subjectId === s.id) })).filter(g => g.works.length),
    [works, subjects],
  )

  const select = id => {
    const next = new URLSearchParams(params)
    if (id == null) next.delete('subject')
    else next.set('subject', id)
    next.delete('view')
    setParams(next, { replace: true })
  }

  return (
    <Page title="Works" className="pb-s6">
      <div className="page-x pt-[calc(var(--top-bar)+4px)]">
        <h1 className="t-case-title fg">Works</h1>
      </div>
      <div className="mt-s3">
        {loaded && <SkyCity groups={groups} selected={subject} onSelect={select} />}
      </div>
    </Page>
  )
}
