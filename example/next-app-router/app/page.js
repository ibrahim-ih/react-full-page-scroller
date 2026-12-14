import SectionScroller from './section-scroller'

export default function HomePage() {
  return (
    <SectionScroller>
      <section>
        <h1>Server-rendered App Router content</h1>
        <p id='server-content'>This child is rendered by a Server Component.</p>
      </section>
    </SectionScroller>
  )
}
