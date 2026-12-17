import './globals.css'

export const metadata = {
  title: 'Next.js App Router integration',
  description: 'A minimal React Full Page Scroller App Router example.'
}

export default function RootLayout({ children }) {
  return (
    <html lang='en'>
      <body>{children}</body>
    </html>
  )
}
