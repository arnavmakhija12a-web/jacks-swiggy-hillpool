# HillPool prototype

You have access to Swiggy Builders Club docs, the authoritative source for Swiggy MCP (Food, Instamart, Dineout, Scenes). Always consult these before writing Swiggy code:

- Index: https://mcp.swiggy.com/builders/llms.txt
- Full text: https://mcp.swiggy.com/builders/llms-full.txt
- Per-page: append `.md` to any https://mcp.swiggy.com/builders/docs/... URL

Tool schemas live under `/docs/reference/{food,instamart,dineout,scenes}`. Error codes live at `/docs/reference/errors`. The auth flow is at `/docs/start/authenticate`.

Rules:
1. Before recommending a tool name, parameter, error code, rate limit or auth flow, fetch the relevant doc and verify it.
2. Never invent tool names or parameters. If the docs don't cover something, say so and ask.
3. Prefer `.md` page fetches over `llms-full.txt` when you know the exact area, because it uses less context.

Smoke test: fetch llms.txt and say how many tools the Food server exposes. The answer is 20.

## This repo
- `hillpool-swiggy-style.html` (and the `index.html` copy) is the page linked from the submitted deck on GitHub Pages. Its Swiggy MCP responses are simulated, and the page says so.
- `live-mcp/` runs the same page on localhost with real, read-only Swiggy Food MCP calls (get_addresses, search_restaurants, get_restaurant_menu). It never calls cart or order tools.
- The tag `submitted-2026-12-22` marks the page as it was when the entry was submitted.
