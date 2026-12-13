import Counter from './Counter'
import Scroller from './Scroller'

export const dynamic = 'force-dynamic'

function Section({ title, children }) {
  return (
    <section>
      <h1>{title}</h1>
      {children}
    </section>
  )
}

export default function Home() {
  return (
    <Scroller>
      <Section title='Server-rendered welcome'>
        <p>This content is rendered by the server.</p>
        <Counter />
      </Section>
      <Section title='Server-rendered about'>
        <p>A second page with server content.</p>
      </Section>
    </Scroller>
  )
}
