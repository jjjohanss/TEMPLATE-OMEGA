import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import '@/index.css'
import ErrorBoundary from '@/components/ErrorBoundary'
import { hydrate } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'

// Pre-rendered pages (scripts/prerender.mjs) include the data they were built with;
// start from it so the page doesn't flash a loading spinner. It's refreshed right away.
if (window.__RQ_STATE__) {
  try { hydrate(queryClientInstance, window.__RQ_STATE__) } catch { /* ignore */ }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  // Outer safety net for crashes outside any page (e.g. while starting up).
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
)
