# Data & state rules

Paths and imports in the examples come from one Vite + React + TanStack Query repo. Use this
repo's own equivalents from `project-detection.md`; if it has none, do not create one just to
satisfy a rule.

## Server state — detected data-fetching stack

Mandatory for every REST call: the UI never requests directly. Use the detected stack:

- TanStack Query/React Query → create a query key factory + `use-*.hook.ts`.
- SWR → create a key factory + fetcher/hook.
- Apollo/urql → use a query/mutation document + the repo's generated/typed hook if it has one.
- No data-fetching library yet → build a service/API layer first; never put requests in components.

```ts
// <module>/api/brand.query-key.ts — declare the key first
export const brandKeys = {
	all: ['brand'] as const,
	byLicense: (license: string) => [...brandKeys.all, 'by-license', license] as const,
};

// <module>/api/brand.api.ts — request + mapping only
export async function getBrandByLicense(license: string): Promise<Brand> {
	const { data } = await axiosInstance.get<ApiResponse<Brand>>(`/client/brands/${license}`);
	if (!data?.element) throw new Error(`Empty brand response for license ${license}`);
	return data.element;
}

// <module>/hooks/use-brand-by-license-query.hook.ts — components only call this
export function useBrandByLicenseQuery(license: string) {
	return useQuery({
		queryKey: brandKeys.byLicense(license),
		queryFn: () => getBrandByLicense(license),
		enabled: Boolean(license),
	});
}
```

Rules:
- Every query key segment must be a **primitive** (string/number/boolean) so structural
  comparison stays stable. Serialize object filters into a string.
- Never build a query key / cache key inline in a component or hook — always via the
  factory/helper.
- Mutations must invalidate or update the correct cache namespace on success.
- **Realtime (WebSocket, SSE…) does not replace queries.** On an event, sync into the
  cache through the data-fetching library's API; do not keep a parallel copy of the state.
- No `useEffect` + HTTP client to fetch. Never store an API response in a client store.

## Client state — detected store

- The client store holds **client state** only: UI state, session, feature flags, realtime
  data that has nowhere else to live. Never REST data that already lives in the server-state cache.
- Stores live at `<module>/stores/use-<name>.store.ts`.
- Select narrowly to limit re-renders: `useChatStore((s) => s.isOpen)`, **not**
  `const store = useChatStore()`.
- Actions live inside the store; never mutate store state from outside.

## API layer

- Where the API files live: `architecture.md`, "One feature's API setup lives in one module".
- The repo's shared HTTP client is the **only** client — do not create new instances, do not scatter direct
  `fetch` calls. No central client in the repo and the task adds an API call → create one, then use it from every new API file.
- Each API function: takes typed parameters, returns a mapped domain type, and **throws** on
  failure (never silently returns `null`).
- A 200 response with an empty body → throw explicitly (see `getBrandByLicense` above).
- BE → domain mapping lives in `api/` or `utils/map-*.ts`, never in a component.
- Read error codes through **one** shared helper (`isNotFoundApiError`, `readApiErrorStatus`…),
  not by reaching into `error.response.status` all over the codebase.
