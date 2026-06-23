# AGENTS.md

## Agent Workflow — Mandatory Checklist

Every request — no matter how small — must follow these steps in order. Do not skip steps.

### Step 1: Gather Context

Before reasoning about the request, collect information:

1. Read relevant `.agents/skills/*.md` files for the domain being touched
2. Use MCP tools to look up any platform/framework APIs you're unsure about
3. Read the source files involved — understand existing patterns, types, and boundaries
4. If the request touches multiple domains, read all relevant skills

Available skills in `.agents/skills/`:

**Platform & Infrastructure:**

| Skill | When to read |
|-------|-------------|
| `tdd/SKILL.md` | Any task that involves writing or modifying tests |
| `api-route/SKILL.md` | Adding or changing Hono API routes |
| `react-component/SKILL.md` | Creating or modifying React components |
| `redis-schema/SKILL.md` | Any Redis key/data structure changes |
| `reddit-api/SKILL.md` | Interacting with Reddit API |
| `devvit-config/SKILL.md` | Devvit configuration changes |
| `realtime/SKILL.md` | Live updates, multiplayer, event-driven features |
| `scheduler/SKILL.md` | Cron jobs, delayed tasks, timed events |
| `media-uploads/SKILL.md` | Uploading images to Reddit at runtime |
| `settings-secrets/SKILL.md` | App settings, API keys, per-installation config |

**Game Engagement (MANDATORY — read before building any game feature):**

| Skill | When to read |
|-------|-------------|
| `engagement-loops/SKILL.md` | **ALWAYS** — before building any new feature, mechanic, or screen |
| `viral-mechanics/SKILL.md` | Sharing, UGC, challenges, or community content |
| `progression-system/SKILL.md` | Streaks, XP, levels, leagues, leaderboards, achievements, flair |
| `daily-content/SKILL.md` | Daily/weekly challenges, scheduled posts, rotating events |

### Step 2: Plan

Write a brief plan before touching any code:

- Which files will be created or modified?
- What types need to change?
- What are the test cases (inputs → expected outputs)?

### Step 3: Write Failing Tests (Red)

Write tests before implementation when adding server logic or shared helpers.

```bash
npm run test
```

### Step 4: Implement (Green)

Make failing tests pass. Follow [Engineering Standards](#engineering-standards) below.

### Step 5: Verify

```bash
npm run test && npm run type-check && npm run lint
```

---

## Tech Stack

- **Frontend**: React 19, Tailwind CSS 4, Vite, Zustand
- **Backend**: Node.js v22 serverless (Devvit), Hono
- **Communication**: Hono REST (`/api/*` from client, `/internal/*` for platform)
- **Tests**: Vitest + `@devvit/test`

## Layout & Architecture

```
src/
├── client/     # React webview (splash.html inline, game.html expanded)
├── server/     # Hono routes, lib helpers, core utilities
└── shared/     # Shared TypeScript types
```

- `/src/server/index.ts` — Hono app entry, exports `app` for tests
- `/src/server/routes/` — API and internal route modules
- `/src/server/lib/` — Redis/business logic helpers
- `/src/client/game/` — Canvas game engine (client-only)
- `/src/client/components/` — React UI overlays
- `/src/client/store/` — Zustand game/session state

### Entrypoints (`devvit.json`)

| Entry | File | Purpose |
|-------|------|---------|
| `default` | `splash.html` | Inline feed preview — keep fast and lightweight |
| `game` | `game.html` | Expanded full game view |

Use `requestExpandedMode(event, 'game')` to switch from splash to game.

## Frontend Rules

- Use `navigateTo` from `@devvit/web/client` — not `window.location`
- Use `showToast` / `showForm` — not `window.alert`
- Persist data via `/api/*` — not `localStorage`
- Prefer named exports over default exports
- Prefer type aliases over interfaces
- Never cast TypeScript types

## Build & Dev Commands

| Command | Purpose |
|---------|---------|
| `npm install` | Install dependencies |
| `npm run build` | Production build to `dist/` |
| `npm run test` | Run all tests (Vitest) |
| `npm run test:watch` | Watch mode |
| `npm run type-check` | TypeScript composite build |
| `npm run lint` | ESLint |
| `npm run dev` | Vite watch + Devvit playtest |
| `npm run deploy` | Test, type-check, lint, upload |

**Before committing:** `npm run test && npm run type-check && npm run lint`

## Engineering Standards

- One function, one concern — functions ≤30 lines
- Pure functions in `shared/` and `server/lib/`
- Fail fast with descriptive errors
- Guard `context.userId` and `context.postId` before use
- Validate all client input at API boundaries
- Identity from `context.userId`, never from request body

## Game Design Standards

Read `engagement-loops/SKILL.md` before building features. Every feature should serve retention, virality, or player investment.

### Reddit Policy Compliance

- ❌ Never gate gameplay behind social actions
- ❌ Never auto-post or auto-subscribe on behalf of users
- ✅ All social actions explicit, manual, and clearly labeled

## MCP Tools

- **Devvit MCP:** `devvit_search` for Devvit/Redis/Reddit API questions
- **Sequential Thinking MCP:** for multi-step logic and architecture decisions

## Global Rules

- Do NOT use `@devvit/public-api` blocks — this project uses Devvit web only
- When adding menu items, triggers, or forms, register endpoints in `devvit.json`
- Only modify files in this repo (`mad-car`) unless explicitly told otherwise

Docs: https://developers.reddit.com/docs/llms.txt
