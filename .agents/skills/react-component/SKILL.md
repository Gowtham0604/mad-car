---
name: react-component
description: Create a React 19 component with optional data fetching and Devvit client effects. Use when adding UI components, views, interactive elements, or wiring client-side fetch to server endpoints.
---

# Add React Component

> All code must follow the **Coding Principles** in AGENTS.md (functional, minimal, readable, modular).

## File placement
- Reusable UI component → `src/client/components/ComponentName.tsx`
- Page/view component → `src/client/views/ViewName.tsx` or entry files like `game.tsx`, `splash.tsx`
- PascalCase filenames always

## React 19 patterns

```tsx
import { useEffect, useState } from 'react';

type MyData = { id: string; value: number };

export const MyComponent = () => {
  const [data, setData] = useState<MyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch('/api/my-endpoint')
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load data');
        const json = await res.json();
        if (json.status === 'error') throw new Error(json.message);
        setData(json.data);
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : 'Unknown error');
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="animate-pulse text-center">Loading...</div>;
  if (error) return <div className="text-red-500 text-center">{error}</div>;
  if (!data) return null;

  return <div>{data.value}</div>;
};
```

## Layout rules

```tsx
<div className="relative h-full min-h-[560px] w-full overflow-hidden bg-black">
  <main className="flex h-full flex-col">{/* content */}</main>
</div>
```

| ❌ Never use | ✅ Use instead |
|---|---|
| `window.location` / `window.assign` | `navigateTo` from `@devvit/web/client` |
| `window.alert` | `showToast` or `showForm` |
| `localStorage` | `fetch('/api/...')` |
| Direct external `fetch('https://...')` | Server proxy endpoint |

## Devvit client effects

```typescript
import {
  showToast,
  showForm,
  navigateTo,
  requestExpandedMode,
  context,
} from '@devvit/web/client';
```

### Expanded mode (inline → fullscreen)

```tsx
import { requestExpandedMode } from '@devvit/web/client';

<button onClick={(event) => requestExpandedMode(event.nativeEvent, 'game')}>
  Play Now
</button>
```

Entrypoint names must match `devvit.json` (`default` → splash, `game` → expanded view).

## Fetch on mount pattern

Use in entry components (`game.tsx`, `splash.tsx`) or dedicated hooks in `src/client/hooks/`.

## Submit data pattern

```tsx
const handleSubmit = async (payload: Record<string, unknown>): Promise<void> => {
  setSubmitting(true);
  setError(null);
  try {
    const res = await fetch('/api/my-endpoint', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Request failed');
    const json = await res.json();
    if (json.status === 'error') throw new Error(json.message);
  } catch (e) {
    setError(e instanceof Error ? e.message : 'Unknown error');
  } finally {
    setSubmitting(false);
  }
};
```

## State management

- Local UI state: `useState`
- Cross-component game state: Zustand (`src/client/store/`)
- Canvas/game loop: keep in `src/client/game/` engine modules

## Checklist before finishing
- [ ] Tests written FIRST for any logic extracted into `.ts` helper files
- [ ] Named exports only — no default exports
- [ ] Tailwind only — no inline `<style>` blocks
- [ ] No `localStorage` / `sessionStorage`
- [ ] All server calls through `/api/*`
- [ ] Loading, error, and success states handled
- [ ] POST requests include `Content-Type: application/json`
- [ ] Client effects only called from user-initiated actions
- [ ] `npm run test` passes with zero failures
