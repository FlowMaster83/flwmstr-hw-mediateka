# Spec: filter the media list by type

Source: `PRD.md` and the answers of the project owner.

## Goal

A person can filter their media list by item type, so the list shows only books, only movies, only series or only games. A list requested without the filter keeps its current content.

## Done when

### Parameter

`GET /media` accepts one new optional query parameter:

- `type`: one of `book`, `movie`, `series`, `game`. Without it, items of all types are listed.
- `type` takes a single value. Several types in one request are not supported.

### Result

- The list contains only the items of the requested type.
- `totalItems` and `totalPages` count only the filtered items.
- The response shape does not change: `items`, `page`, `perPage`, `totalItems`, `totalPages`.
- A person sees only their own items (PRD rule 2). The filter does not change this. Items of other users never affect the list or the totals.
- A request with no item of the requested type returns 200 with `items: []`, `totalItems: 0` and `totalPages: 0`.
- A `page` after the last page returns an empty list with correct totals.

### Together with other list features

- `type` and `status` work together. The list contains the items that match both. Example: `type=book&status=completed` lists the completed books.
- `type` works with `sort` and `order`. The sorting applies to the filtered items only. Example: `type=book&sort=rating` lists books, highest rating first, items without a rating last.
- `type` works with `page` and `perPage`. The order holds across pages: page 2 continues where page 1 ends, with no repeated and no missing items.
- Without `sort` and `order`, the order is the same as before: newest first (PRD rule 12).
- Any combination of `type`, `status`, `sort`, `order`, `page` and `perPage` is allowed.

### Documentation

- `docs/openapi.yaml` describes `type`, its values and the 400 errors below.
- The route test for the description still passes.
- `PRD.md` states the filter after the feature works, not before:
  - "Core features" lists the list filter by `type`.
  - "Out of scope for now" no longer lists the type filter. Other extra list filters stay out of scope.

## Edge cases

- A `type` value other than `book`, `movie`, `series` or `game` returns 400. Example: `type=podcast`.
- Values are case sensitive, as for `status`. `Book` returns 400.
- An empty value (`type=`) returns 400. An empty value is not the same as a missing parameter.
- Spaces at the start or end of the value are ignored. `type=%20book` works as `type=book`.
- A value that is empty after the spaces are removed (`type=%20`) returns 400. A space inside the value (`type=boo%20k`) returns 400.
- A `type` that appears more than once in the query returns 400. Example: `type=book&type=movie`.
- `type` combined with `status` can match no item. The result is then an empty list with correct totals.
- A list with no items returns an empty list with correct totals.

## Out of scope

- Filter by several types at once.
- Other extra list filters: by rating, title, date or `completedAt`.
- Search by title.
- New media types.
- Counts per type in one response.
- A change of the response shape.
- A change of the default order.
- A change of the rules of `status`, `sort`, `order`, `page` and `perPage`.

## Open questions
