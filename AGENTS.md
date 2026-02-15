# AGENTS.md

OpenCode Session Viewer — Development Guidelines for Agentic Coding

## Build, Test, and Development Commands

### Primary Commands
```bash
npm start              # Run full dev stack (backend + frontend concurrently)
npm run dev            # Frontend only: Vite dev server on :5173
npm run server         # Backend only: Express API on :3000 with nodemon
npm run build          # Production build to dist/
npm run preview        # Preview production build
npm test               # Run full test suite with Vitest
```

### Running Individual Tests
```bash
# Run specific test file
npx vitest run tests/scanner.test.js

# Run tests matching pattern
npx vitest run -t "normalizes missing"

# Watch mode for development
npx vitest tests/scanner.test.js
```

### Project Structure
```
src/
├── server/         # Node.js/Express backend (port 3000)
│   ├── index.js    # API server with caching
│   ├── scanner.js  # OpenCode storage parser
│   └── websocket.js # Real-time updates via ws
├── client/         # Svelte 5 frontend (port 5173)
│   ├── components/ # Svelte components
│   ├── utils/      # Client utilities
│   └── main.js     # App entry point
└── shared/         # Shared types and helpers
tests/              # Vitest test suites
```

## Code Style Guidelines

### JavaScript / Node.js (Backend)
- **Module System**: ES modules (`import`/`export`) — `"type": "module"` in package.json
- **Imports Order**:
  1. Node built-ins with `node:` prefix: `import { readdir } from 'node:fs/promises'`
  2. Third-party packages
  3. Relative local modules with `.js` extension
- **Async Patterns**: Prefer async/await over promise chaining
- **Naming**:
  - Functions and variables: `camelCase`
  - Component/constructors: `PascalCase`
  - Constants: `UPPER_SNAKE_CASE`
- **Strings**: Double quotes preferred
- **Error Handling**: Always include try/catch for async operations, log with context prefix
- **Console Logging**: Use prefixes: `[server]`, `[scanner]`, `[ws]` for grepability
- **Safe Defaults**: Use `??` for null coalescing, provide fallback values for missing data

### Svelte / Frontend
- **Svelte Version**: 5 with runes (`$state`, `$effect`)
- **Props**: `export let propName = defaultValue`
- **Events**: `on:eventname={handler}` dispatch CustomEvent with `.detail`
- **Reactivity**: Use `$: stmt` for derived state, `$effect(() => {})` for side effects
- **Lifecycle**: `onMount(() => {})` for initialization
- **Imports**: Svelte components use relative paths without extension
- **Styling**: TailwindCSS utility classes, responsive-first (mobile → desktop)

### CSS / Tailwind
- **Version**: TailwindCSS v3 (NOT v4 — v4 incompatible with current config)
- **Theme**: Zinc color scale (`bg-zinc-50`, `text-zinc-800`, etc.)
- **Dark Mode**: Explicit `dark:` prefix required (not auto-detected)
- **Spacing**: `p-6`, `gap-4`, `space-y-6` preferred over arbitrary values
- **Responsive**: Mobile-first → `md:`, `lg:` breakpoints

### Testing (Vitest)
- **Framework**: Vitest with `globals: true` (no need to import describe/it/expect)
- **Pattern**: `describe('feature', () => { it('should do X', async () => { ... }) })`
- **Mocking**: `vi.mock('module')` at top level, `vi.fn()` for functions
- **Setup**: `beforeEach(() => { vi.clearAllMocks() })`
- **Assertions**: `expect().toEqual()`, `expect().toHaveBeenCalledWith()`
- **File Naming**: `*.test.js` in `tests/` directory

## Architecture Patterns

### Backend Data Flow
1. **Scanner** (`scanner.js`) reads OpenCode storage:
   - `~/.local/share/opencode/storage/project/*.json` → projects
   - `~/.local/share/opencode/storage/session/{projectID}/*.json` → sessions
   - `~/.local/share/opencode/storage/message/{sessionID}/*.json` → message headers
   - `~/.local/share/opencode/storage/part/msg_{id}/*.json` → actual content (text/reasoning/tools)
2. **API Server** (`index.js`) provides cached REST endpoints:
   - `GET /api/health` — health check
   - `GET /api/projects` — all projects
   - `GET /api/sessions?projectId=X` — sessions for project
   - `GET /api/messages?sessionId=X` — messages for session
3. **WebSocket** (`websocket.js`) broadcasts file changes:
   - Events: `file:add`, `file:change`, `file:unlink`
   - Payload: `{ type, path }`

### Frontend Data Flow
- **ProjectSidebar** → emits `projectSelect` with `{ id }`
- **SessionTree** → receives project, emits `sessionSelect` with `{ id }`
- **MessageViewer** → fetches messages by session, displays text/reasoning/tools
- **WebSocket client** → receives file events, triggers reload via incrementing tokens

### Performance Considerations
- **Caching**: Backend scan results cached until file changes detected
- **Pending Request Queue**: Multiple concurrent scan requests coalesced into single scan
- **Message Counts**: Pre-computed by scanner to avoid N+1 queries
- **Part Aggregation**: Text/reasoning/tool parts read and joined by scanner

## Type Conventions (JSDoc)

Define types in `src/shared/types.js` using JSDoc comments:
```javascript
/**
 * @typedef {Object} Message
 * @property {string} id
 * @property {string} sessionID
 * @property {string} role
 * @property {Object} [time]
 */
```

## Error Handling

- **Backend**: Log error with context, return 500 with `{ error: "message" }`
- **Frontend**: Catch fetch errors, display user-friendly message, log to console
- **Scanner**: Skip unreadable files with warning, continue scanning (fail-open)

## Git Workflow

- Atomic commits per logical change
- Commit message format: `{type}: {description}`
- Types: `feat`, `fix`, `refactor`, `perf`, `docs`, `test`, `chore`

## Development Notes

- OpenCode storage path: `~/.local/share/opencode/storage/`
- Backend defaults to port 3000, frontend to 5173
- No TypeScript — plain JavaScript with JSDoc types
- No ESLint/Prettier config — follow style conventions in this file
- Message parts are aggregated: type="text" → text, type="reasoning" → reasoning, type="tool" → tool_logs
