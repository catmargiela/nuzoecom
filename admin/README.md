# NUZO back office

React interface of the Go API in `../backend`, which serves it in production.

```bash
bun install
bun run dev     # http://localhost:5180, with the backend running on 127.0.0.1:8080
bun run lint && bun run test && bun run build
```

- `src/lib/types.ts` mirrors the JSON of the API: change both together.
- `src/lib/product-draft.ts`: the product form, its options and variants.
- `src/pages`: one file per screen; `src/components/ui.tsx`: shared pieces.
