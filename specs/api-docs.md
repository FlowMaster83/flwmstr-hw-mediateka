# Spec: API documentation

Source: `PRD.md` and the answers of the project owner.

## Goal

A person who runs the app can read what every endpoint accepts, returns and rejects, and can try a request, without reading the source code. The description stays correct when the API changes.

## Done when

### The page

- `GET /docs/` shows an interactive API page.
- `GET /docs` without a trailing slash redirects (301) to `/docs/`.
- The page opens without logging in.
- The page opens in every run mode, including production.
- The page opens and works without internet access.
- The raw description file is not served by the app.

### The description

- The description lives in `docs/openapi.yaml`, in the OpenAPI format. Its text is in English.
- It covers every endpoint that exists now:
  - `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`.
  - `GET /media`, `POST /media`, `GET /media/:id`, `PATCH /media/:id`, `DELETE /media/:id`.
- For each endpoint the page shows:
  - what the endpoint accepts: body, query and path parameters, with the limits from the PRD business rules;
  - what it returns on success;
  - every error status it can return, with the response shape, except 500.
- A short introduction states once that any endpoint can return 500 with `message`.
- Error responses use two shared shapes, each described once:
  - validation error (400): `message` and `errors` (field name to a list of messages);
  - any other error: `message`.
- Endpoints behind login are marked as such.
- The description of `POST /auth/login` says that a session lasts 7 days and is not renewed (PRD rule 14).
- Request examples exist for `POST /auth/register`, `POST /auth/login`, `POST /media` and `PATCH /media/:id`. One response example shows a media list with pagination.

### Trying a request

- The page lets a person log in as the demo user (`demo@example.com`, `password123`) with one action.
- After that login, the person can run requests to the endpoints behind login from the same page.
- When the demo user does not exist, the login returns 401, as for any wrong credentials. `README.md` tells the reader to run `npm run db:reset` first.

### Staying correct

- A test fails when the app has a route that `docs/openapi.yaml` does not describe.
- A test fails when `docs/openapi.yaml` describes a route that the app does not have.
- The test ignores `/docs`. The description does not list it.
- Tests check that `/docs` redirects to `/docs/`, that `/docs/` opens without a session, and that `/docs/openapi.yaml` returns 404.
- The "Docs" section of `CLAUDE.md` says: update `docs/openapi.yaml` when an endpoint changes.
- `README.md` explains how to open the page.

## Edge cases

The description states each of these behaviors. It presents them as current behavior, without a "not confirmed" mark.

Access and sessions:

- A request to an endpoint behind login without a session returns 401.
- A request with an expired session (older than 7 days) returns 401.
- Wrong credentials on login return 401 with one message for both an unknown email and a wrong password.
- `POST /auth/logout` without a session returns 204, not 401.

Registration:

- A duplicate email on register returns 409. Emails are lowercased, so `A@x.com` and `a@x.com` are the same email (PRD rule 13).
- A password shorter than 8 characters returns 400 (PRD rule 13).

Media items:

- Another user's item and a missing item both return 404 (PRD rule 2).
- Two items can have the same title (PRD rule 10).
- `rating` sent with a status other than `completed` returns 400 (PRD rule 6). This includes a `PATCH` that sends only `rating` for an item that is not `completed`.
- The server sets `completedAt` when an item becomes `completed`. The client cannot set it (PRD rule 7).
- A `completed` item keeps its `completedAt`. Its `rating` can change (PRD rule 8).
- A change from `completed` to another status clears `rating` and `completedAt` without a warning.
- A `completed` item can exist without a rating. A rating cannot be removed while the item stays `completed`.
- A path id that is not a whole number from 1 to 2147483647 returns 400.
- A `PATCH /media/:id` with an empty body returns 400.
- A request body with an unknown field returns 400.
- A malformed JSON body returns 400 with the validation error shape.

Media list:

- Items come newest first (PRD rule 12).
- A `status` that is not a valid status returns 400.
- A `page` below 1, or a `perPage` outside 1 to 100, returns 400 (PRD rule 12).
- A `page` after the last page returns an empty list with correct totals.

## Out of scope

- Generating the description from the code.
- Generating client libraries.
- Versioning of the API or of the description.
- Describing endpoints that do not exist yet (sort the media list by rating, filter the media list by type). The person who builds them updates the description.
- Examples in several programming languages.
- Checking field-level details or response bodies in the route test.
- Login from the page over plain HTTP in production. The session cookie is sent over HTTPS only there, and this task does not change that.

## Open questions

None.
