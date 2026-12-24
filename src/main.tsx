import React from 'react'
import ReactDOM from 'react-dom/client'
import './styles.css'

type BoundaryState = { error: string | null }

class AppErrorBoundary extends React.Component<React.PropsWithChildren, BoundaryState> {
  state: BoundaryState = { error: null }

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return { error: error instanceof Error ? error.message : String(error) }
  }

  componentDidCatch(error: unknown) {
    console.error('ROLLO app render failed:', error)
  }

  render() {
    if (this.state.error) {
      return (
        <main style={{ minHeight: '100svh', padding: '48px 24px', background: '#F4EBDD', color: '#29231F', fontFamily: 'sans-serif' }}>
          <p style={{ letterSpacing: '.14em', fontSize: 11 }}>ROLLO · STARTUP ERROR</p>
          <h1 style={{ fontSize: 30 }}>アプリを起動できませんでした。</h1>
          <p style={{ lineHeight: 1.7 }}>次のエラー内容を確認してください。</p>
          <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', padding: 14, background: '#E9DDCB', borderRadius: 10 }}>{this.state.error}</pre>
          <button onClick={() => window.location.reload()} style={{ padding: '13px 20px', border: 0, background: '#29231F', color: '#F4EBDD', borderRadius: 8 }}>再読み込み · RELOAD</button>
        </main>
      )
    }
    return this.props.children
  }
}

const root = document.getElementById('root')
if (root) {
  const reactRoot = ReactDOM.createRoot(root)
  const showStartupError = (error: unknown) => {
    console.error('ROLLO startup failed:', error)
    const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error)
    reactRoot.render(
      <main style={{ minHeight: '100svh', padding: '48px 24px', background: '#F4EBDD', color: '#29231F', fontFamily: 'sans-serif' }}>
        <p style={{ letterSpacing: '.14em', fontSize: 11 }}>ROLLO · STARTUP ERROR</p>
        <h1 style={{ fontSize: 30 }}>アプリを起動できませんでした。</h1>
        <p style={{ lineHeight: 1.7 }}>起動時にエラーが発生しました。次の内容を共有してください。</p>
        <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', padding: 14, background: '#E9DDCB', borderRadius: 10 }}>{message}</pre>
        <button onClick={() => window.location.reload()} style={{ padding: '13px 20px', border: 0, background: '#29231F', color: '#F4EBDD', borderRadius: 8 }}>再読み込み · RELOAD</button>
      </main>
    )
  }

  reactRoot.render(<main style={{ minHeight: '100svh', display: 'grid', placeItems: 'center', background: '#F4EBDD', color: '#29231F', fontFamily: 'sans-serif' }}>ROLLO を起動しています…</main>)

  // Load App dynamically so module-loading failures are shown instead of a blank page.
  import('./App')
    .then(({ default: App }) => {
      reactRoot.render(
        <React.StrictMode>
          <AppErrorBoundary><App /></AppErrorBoundary>
        </React.StrictMode>,
      )
    })
    .catch(showStartupError)
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch((error) => {
      console.error('ROLLO service worker registration failed:', error)
    })
  })
}
