// Build-time page renderer (see scripts/prerender.mjs).
// Renders a page of the site to HTML with the same React components the browser uses,
// after fetching the data that page asks for, so search engines and link previews get
// the real headings and text without running JavaScript.
import React from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { QueryClient, QueryClientProvider, dehydrate } from "@tanstack/react-query";
import { AppRoutes } from "./App.jsx";
import { AuthProvider } from "@/lib/AuthContext";
import { ssrHead } from "@/hooks/useDocumentHead";

function tree(url, client) {
  return (
    <AuthProvider>
      <QueryClientProvider client={client}>
        <StaticRouter location={url}>
          <AppRoutes />
        </StaticRouter>
      </QueryClientProvider>
    </AuthProvider>
  );
}

// Render, fetch whatever data the page asked for, render again (up to 4 rounds,
// for data that depends on other data). Returns the HTML, the page's head details
// (title, description…), the fetched data, and whether any data failed to load.
export async function render(url) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: 0, gcTime: Infinity } } });
  const tried = new Set();
  let html = "";
  for (let round = 0; round < 4; round++) {
    ssrHead.current = null;
    html = renderToString(tree(url, client));
    const pending = client.getQueryCache().getAll().filter(
      (q) => q.state.status === "pending" && !tried.has(q.queryHash) && q.options.queryFn && q.options.enabled !== false
    );
    if (!pending.length) break;
    await Promise.all(pending.map((q) => { tried.add(q.queryHash); return q.fetch().catch(() => {}); }));
  }
  const queries = client.getQueryCache().getAll();
  const failed = queries.filter((q) => q.state.status === "error").map((q) => q.queryHash);
  const state = dehydrate(client, { shouldDehydrateQuery: (q) => q.state.status === "success" });
  return { html, head: ssrHead.current, state, failed };
}
