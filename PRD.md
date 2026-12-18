# PRD: mediateka-api

## Product

A REST API for a personal media list. Each user is one person who keeps their own list of books, movies, series and games. Users never see each other's records. There is no frontend. The project runs locally only.

## Users

- One user = one person with one private list.
- No roles, no admin, no shared or public lists.

## Core features

- Register, log in, log out, read the current user (`/auth/*`).
- Create, read, update, delete and list media items (`/media`, `/media/:id`).
- List filter by `status` and by `type` (one type per request), with pagination.
- List sort by `createdAt` or `rating` (`sort`, `order`).

## Media item

Fields: `title`, `type` (`book`, `movie`, `series`, `game`), `status` (`planned`, `in_progress`, `completed`), `rating`, `completedAt`.

## Business rules

1. One user account is one person. That person keeps one personal list of books, movies, series and games.
2. Users never see each other's items. A user sees and changes only their own items. A foreign item returns 404.
3. `title` is trimmed, 1 to 100 characters.
4. `status` defaults to `planned`.
5. `rating` is an integer from 1 to 5.
6. `rating` exists only on `completed` items. Sending it with another status is a validation error.
7. The server sets `completedAt` when an item becomes `completed`. The client cannot set it.
8. A `completed` item keeps its `completedAt`. Its `rating` can change.
9. Any status transition is allowed.
10. Duplicates are allowed. There is no uniqueness on title.
11. Deletion is hard. There is no trash.
12. List order: newest first by default. `sort=rating` orders by rating (highest first by default); items without a rating come last. `order` (`asc`, `desc`) needs `sort`. Page size is 1 to 100, default 20.
13. Passwords have at least 8 characters. Emails are lowercased and unique.
14. A session lasts 7 days, with no renewal.
15. API messages are in English.

## Out of scope for now

Roles, shared lists, password reset, account changes, login rate limits, soft delete, new media types, extra list filters (other than `status` and `type`).

## Open questions

- Leaving `completed` clears `rating` and `completedAt` without warning. Is this intended? (Unanswered, "don't know".)
- Can an item be `completed` without a rating? Can a rating be removed while the item stays `completed`? Today the first is allowed and the second is rejected. (Unanswered, "don't know".)
- Is a limit on items per user needed? (Not asked.)
- Are CI and a `build` script needed? None exist. (Not asked.)

## Business rules taken from code

| Rule | Source |
| --- | --- |
| Rating only when status is `completed`, else 400 | `src/media/completion-rule.ts:22-31` |
| Leaving `completed` clears rating and `completedAt` | `src/media/completion-rule.ts:32` |
| `completed` keeps `completedAt`; rating can change | `src/media/completion-rule.ts:35-41` |
| Becoming `completed` sets `completedAt` to now; rating defaults to null | `src/media/completion-rule.ts:43` |
| Title trim, 1 to 100 | `src/media/media.schema.ts:7` |
| Rating integer 1 to 5 | `src/media/media.schema.ts:9` |
| Default status `planned` | `src/media/media.schema.ts:14` |
| Unknown fields rejected; update needs at least one field | `src/media/media.schema.ts:11, 18-29` |
| `page` ≥ 1, default 1; `perPage` 1 to 100, default 20 | `src/media/media.schema.ts:33-34` |
| List sorted by `createdAt` desc, then `id` desc, unless `sort` and `order` say otherwise | `src/media/media.service.ts:44-57` |
| Foreign or missing item gives 404 | `src/media/media.service.ts:66-73, 119-125` |
| Hard delete | `src/media/media.service.ts:120` |
| Email lowercased; password at least 8 | `src/auth/auth.schema.ts:3, 7` |
| Duplicate email gives 409 | `src/auth/auth.service.ts:52` |
| Wrong credentials give 401 with one message | `src/auth/auth.service.ts:62-67` |
| Session TTL 7 days | `src/auth/auth.service.ts:9` |
