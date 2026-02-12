# Mock API (Frontend-only)

This folder provides an in-browser mock backend for `/api/v4/*` endpoints.

## Enable / disable

- Enable mock mode:
  - `cd client && npm run dev:mock`
  - `cd client && npm run build:mock`
- Disable mock mode (real backend):
  - `cd client && npm run dev`
  - `cd client && npm run build`

Mock mode is controlled by `VITE_USE_MOCK_API=1`.
Orders/details are mocked by default in this mode. To force live DB orders while keeping other mock endpoints:
- `VITE_USE_MOCK_API=1 VITE_MOCK_ORDERS=0 npm run dev`

## Where to edit demo data

File: `client/src/mock/data/mockData.js` (currently re-exporting `realMockData.json`)

Main sections:
- `snapshots`: pair + venue metrics for date ranges.
- `pair_venues`: expanded venues table per pair (`/pairs/{pair}/venues`).
- `deep_dive`: Lost Deals deep-dive per pair/chain.
- `lost_deals`: rows for Lost Deals page.
- `root_orders`: rows for Orders + PairDetails tables.
- `order_details`: full payloads for Order Details + hops/matches.

Current mock coverage:
- `root_orders`: real-derived snapshot (thousands of rows).
- `lost_deals`: real-derived snapshot (thousands of rows).
- `order_details`: pinned real detail IDs + synthetic fallback for any other order ID.
- `pairs` in Overview: base fixtures + synthetic pair generation in mock API (for denser Pairs Grid).

## Add your own date windows

Mock selector uses query period start date and picks a snapshot by `range.start` / `range.end`.

Example:
```js
{
  id: 'my_custom_window',
  range: { start: '2026-03-01', end: '2026-03-07' },
  period_label: 'Custom Week',
  pairs: [...],
  venues: [...],
}
```

If requested date is outside all windows, mock API uses nearest edge snapshot.

## Expand data volume

In `client/src/mock/data/mockData.js`, adjust:
- `const days = 35` inside `LOST_DEALS_MONTH` (rows scale up/down).
- `const days = 35` inside `ROOT_ORDERS_MONTH` (orders + details scale up/down).

Synthetic pair generation logic is in `client/src/mock/mockApi.js` (`augmentPairs`).
