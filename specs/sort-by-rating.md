# Spec: sort the media list by rating

Source: `PRD.md` and the answers of the project owner.

## Goal

A person can sort their media list by rating, so the best-rated items come first (or last). A list requested without sorting keeps its current order.

## Done when

### Parameters

`GET /media` accepts two new optional query parameters:

- `sort`: `createdAt` or `rating`. Default: `createdAt`.
- `order`: `asc` or `desc`.

### Order

- Without `sort` and `order`, the order is the same as before: newest first (PRD rule 12), then higher `id` first.
- `sort=createdAt` without `order` gives newest first.
- `sort=createdAt&order=asc` gives oldest first. Items with the same `createdAt` come lower `id` first. The list is the exact reverse of `sort=createdAt&order=desc`.
- `sort=rating` without `order` gives the highest rating first (`desc`).
- `sort=rating&order=asc` gives the lowest rating first.
- Items without a rating are always last, for both `asc` and `desc`.
- Items with the same rating come newest first, then higher `id` first. `order` does not change this.

### Together with other list features

- `sort` and `order` work with the `status` filter.
- `sort` and `order` work with pagination. The order holds across pages: page 2 continues where page 1 ends, with no repeated and no missing items.
- The response shape does not change: `items`, `page`, `perPage`, `totalItems`, `totalPages`.
- A person sees only their own items (PRD rule 2). Sorting does not change this.

### Documentation

- `docs/openapi.yaml` describes `sort` and `order`, their values, their defaults and the 400 errors below.
- The route test for the description still passes.
- `PRD.md` states the sorting: rule 12 mentions sorting by rating, and "Core features" lists it. The PRD changes after the feature works, not before.

## Edge cases

- A `sort` value other than `createdAt` or `rating` returns 400.
- An `order` value other than `asc` or `desc` returns 400.
- Values are case sensitive, as for `status`. `Rating` and `ASC` return 400.
- An empty value (`sort=`, `order=`) returns 400. An empty value is not the same as a missing parameter. `order=` without `sort` also returns 400.
- A `sort` or `order` that appears more than once in the query returns 400.
- `order` without `sort` returns 400.
- Only `completed` items can have a rating (PRD rule 6). With `status` set to `planned` or `in_progress`, no item has a rating. The order is then newest first, then higher `id` first, for both `asc` and `desc`.
- A `completed` item without a rating counts as an item without a rating.
- A list with no items returns an empty list with correct totals.
- A `page` after the last page returns an empty list with correct totals.

## Out of scope

- Sorting by other fields (`title`, `completedAt`, `type`, `updatedAt`).
- Sorting by several fields at once.
- Filter by rating.
- A change of the response shape.
- A change of the default order.

## Open questions

None.
