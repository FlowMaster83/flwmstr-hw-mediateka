# mediateka-api

## Docs

- `PRD.md`: read before you add or change a feature, a business rule or an API response, and before you write a spec.
- `ROADMAP.md`: read when you choose what to work on next, or when you finish a task listed there.
- `specs/`: read the spec of a feature before you work on that feature. The feature is done when every item under "Done when" in its spec is met.
- `docs/openapi.yaml`: update it in the same change when an endpoint changes. The Swagger UI page at `/docs` shows it.

## Reuse, do not rebuild

Domains live in `src/<domain>/` as `<domain>.router.ts`, `.controller.ts`, `.service.ts`, `.schema.ts`. Add new code in that shape.

- Validation: add a Zod schema to the domain's `*.schema.ts`. Wire it with `validate({ body, query, params })` (`src/middleware/validate.ts`). Existing schemas: `createMediaSchema`, `updateMediaSchema`, `listMediaQuerySchema`, `mediaIdParamsSchema`, `ratingSchema` (`src/media/media.schema.ts`); `registerSchema`, `loginSchema` (`src/auth/auth.schema.ts`); `envSchema` (`src/config/env.ts`).
- Validated query and params: read `res.locals.query` and `res.locals.params`. Express 5 `req.query` is read-only. Body is in `req.body`.
- Auth: `authenticate` guards routes. `getAuthUser(res)` returns the user (`src/middleware/authenticate.ts`).
- Errors: throw `createError(status, message)` from `http-errors` in services. Throw `ZodError` for validation failures, including business rules. `errorHandler` maps both (`src/middleware/error-handler.ts`).
- Media status, rating and `completedAt`: always go through `applyCompletionRule` (`src/media/completion-rule.ts`).
- Ownership: every media query filters by `userId`. A foreign record returns 404 (`getById`, `remove` in `src/media/media.service.ts`).
- Response shape for media: reuse `mediaSelect` and `MediaItem` (`src/media/media.service.ts`).
- Token hashing: `hashToken` (`src/helpers/hash-token.ts`). Logging: `logger` (`src/logger.ts`). DB client: `prisma` (`src/db/prisma.ts`).

## Checks

Before you report a change, run these commands:

- `npm run typecheck`
- `npm run lint`
- `npm run format:check`

## Gotchas

- `npm test` is destructive: its global setup deletes `test.db` and runs `prisma migrate deploy` (`vitest.global-setup.ts`). Run it only when file and database changes are acceptable.
- Import local files with the `.ts` extension. `rewriteRelativeImportExtensions` and `erasableSyntaxOnly` are on (`tsconfig.json`). No enums, namespaces or parameter properties.
- `generated/prisma` is produced by `prisma generate` and is git-ignored. Run `npm run setup` if it is missing.
- `npm run db:reset` wipes `dev.db` and reseeds it. Run it only on request.
- Enums are plain TEXT in SQLite (`prisma/migrations/20261117152212_init/migration.sql`). Only code enforces valid values. A new `MediaType` needs a schema change and a migration.
- `updateMediaSchema` is strict. Unknown fields give 400. An empty body gives 400.
- Leaving `completed` clears `rating` and `completedAt` silently. Sending `rating` with a non-completed status gives 400.
- `create` sets `createdAt` explicitly, so list order matches `now` (`src/media/media.service.ts:89`).
- All API messages are English.
- `.env` is secret. Read `.env.example` for variable names.
