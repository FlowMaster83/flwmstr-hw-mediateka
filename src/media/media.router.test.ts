import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { prisma } from "../db/prisma.ts";

// An agent keeps the session cookie between requests, like a browser.
let agent = request.agent(app);

beforeEach(async () => {
  // Sessions and media items are deleted together with their user.
  await prisma.user.deleteMany();

  agent = request.agent(app);
  await agent
    .post("/auth/register")
    .send({ email: "user@example.com", password: "password123" });
});

describe("POST /media", () => {
  it("creates an item with the planned status by default", async () => {
    const res = await agent
      .post("/media")
      .send({ title: "Dune", type: "book" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Dune",
      type: "book",
      status: "planned",
      rating: null,
      completedAt: null,
    });
  });

  it("sets the completion date when creating a completed item", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 5 });

    const item = await prisma.mediaItem.findFirstOrThrow();
    expect(item.completedAt).toBeInstanceOf(Date);
  });

  it("rejects an item without a title", async () => {
    const res = await agent.post("/media").send({ type: "book" });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.title");
  });
});

describe("GET /media/:id", () => {
  it("returns an item by id", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: item.id, title: "Dune" });
  });

  it("returns 404 for an item that does not exist", async () => {
    const res = await agent.get("/media/999999");

    expect(res.status).toBe(404);
  });
});

describe("PATCH /media/:id", () => {
  it("updates the title of an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent
      .patch(`/media/${item.id}`)
      .send({ title: "Dune Messiah" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Dune Messiah", type: "book" });
  });

  it("rejects an empty update", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({});

    expect(res.status).toBe(400);
  });
});

describe("DELETE /media/:id", () => {
  it("deletes an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.mediaItem.count()).toBe(0);
  });
});

describe("GET /media", () => {
  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media");

    expect(res.status).toBe(401);
  });

  it("lists the newest items first by default", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Third" }, { title: "Second" }, { title: "First" }],
    });
  });

  it("filters items by status", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed" });
    await agent
      .post("/media")
      .send({ title: "Hades", type: "game", status: "planned" });

    const res = await agent.get("/media?status=completed");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("returns the requested page with the totals", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media?page=2&perPage=2");

    expect(res.body).toMatchObject({
      items: [{ title: "First" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("rejects an invalid page number", async () => {
    const res = await agent.get("/media?page=0");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.page");
  });
});

describe("GET /media sorting", () => {
  async function addItem(title: string, rating?: number): Promise<void> {
    await agent
      .post("/media")
      .send(
        rating === undefined
          ? { title, type: "book" }
          : { title, type: "book", status: "completed", rating },
      );
  }

  async function titles(query: string): Promise<string[]> {
    const res = await agent.get(`/media${query}`);
    expect(res.status).toBe(200);
    const body = res.body as { items: { title: string }[] };
    return body.items.map((item) => item.title);
  }

  beforeEach(async () => {
    await addItem("A-none");
    await addItem("B-3", 3);
    await addItem("C-5", 5);
    await addItem("D-3", 3);
    await addItem("E-none");
  });

  it("keeps the default order without sort and order", async () => {
    expect(await titles("")).toEqual(["E-none", "D-3", "C-5", "B-3", "A-none"]);
  });

  it("sorts by rating, highest first, by default", async () => {
    expect(await titles("?sort=rating")).toEqual([
      "C-5",
      "D-3",
      "B-3",
      "E-none",
      "A-none",
    ]);
  });

  it("sorts by rating ascending with unrated items last", async () => {
    expect(await titles("?sort=rating&order=asc")).toEqual([
      "D-3",
      "B-3",
      "C-5",
      "E-none",
      "A-none",
    ]);
  });

  it("sorts by createdAt ascending as the reverse of descending", async () => {
    const desc = await titles("?sort=createdAt&order=desc");
    const asc = await titles("?sort=createdAt&order=asc");

    expect(asc).toEqual([...desc].reverse());
    expect(asc[0]).toBe("A-none");
  });

  it("puts a completed item without a rating last", async () => {
    await agent
      .post("/media")
      .send({ title: "F-done", type: "book", status: "completed" });

    const result = await titles("?sort=rating&order=desc");

    expect(result.slice(-3)).toEqual(["F-done", "E-none", "A-none"]);
  });

  it("works with the status filter and pages without repeats", async () => {
    const completed = await titles("?status=completed&sort=rating");
    const page1 = await titles("?sort=rating&perPage=2&page=1");
    const page2 = await titles("?sort=rating&perPage=2&page=2");
    const page3 = await titles("?sort=rating&perPage=2&page=3");

    expect(completed).toEqual(["C-5", "D-3", "B-3"]);
    expect([...page1, ...page2, ...page3]).toEqual(
      await titles("?sort=rating"),
    );
  });

  it.each(["asc", "desc"])(
    "orders newest first when no item has a rating (order=%s)",
    async (order) => {
      expect(
        await titles(`?status=planned&sort=rating&order=${order}`),
      ).toEqual(["E-none", "A-none"]);
    },
  );

  it("does not list another user's items when sorting", async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent
      .post("/media")
      .send({ title: "Other-5", type: "book", status: "completed", rating: 5 });

    const result = await titles("?sort=rating&order=desc&perPage=100");

    expect(result).not.toContain("Other-5");
    expect(result).toHaveLength(5);
  });

  describe("items with the same createdAt", () => {
    const sameTime = new Date("2026-01-01T00:00:00.000Z");

    async function insertTied(
      ratings: (number | null)[],
    ): Promise<{ ids: number[]; userId: number }> {
      const user = await prisma.user.findUniqueOrThrow({
        where: { email: "user@example.com" },
      });
      await prisma.mediaItem.deleteMany();
      for (const [index, rating] of ratings.entries()) {
        await prisma.mediaItem.create({
          data: {
            title: `T${String(index)}`,
            type: "book",
            status: rating === null ? "planned" : "completed",
            rating,
            userId: user.id,
            createdAt: sameTime,
          },
        });
      }
      const items = await prisma.mediaItem.findMany({
        orderBy: { id: "asc" },
      });
      return { ids: items.map((item) => item.id), userId: user.id };
    }

    async function ids(query: string): Promise<number[]> {
      const res = await agent.get(`/media${query}`);
      expect(res.status).toBe(200);
      const body = res.body as { items: { id: number }[] };
      return body.items.map((item) => item.id);
    }

    it("breaks ties by id, in the direction of order, for createdAt", async () => {
      const { ids: all } = await insertTied([null, null, null, null]);

      expect(await ids("?sort=createdAt&order=asc")).toEqual(all);
      expect(await ids("?sort=createdAt&order=desc")).toEqual(
        [...all].reverse(),
      );
      expect(await ids("")).toEqual([...all].reverse());
    });

    it("breaks ties by id, highest first, for rating in both directions", async () => {
      const { ids: all } = await insertTied([3, 3, 5, 3, null, null]);
      const [a, b, c, d, e, f] = all as [
        number,
        number,
        number,
        number,
        number,
        number,
      ];

      expect(await ids("?sort=rating&order=desc")).toEqual([c, d, b, a, f, e]);
      expect(await ids("?sort=rating&order=asc")).toEqual([d, b, a, c, f, e]);
    });

    it("keeps pages stable across tied rows", async () => {
      const ratings = Array.from({ length: 30 }, (_, i) =>
        i % 4 === 0 ? null : (i % 3) + 1,
      );
      await insertTied(ratings);

      for (const query of [
        "sort=rating&order=desc",
        "sort=rating&order=asc",
        "sort=createdAt&order=asc",
        "sort=createdAt&order=desc",
      ]) {
        const full = await ids(`?${query}&perPage=100`);
        const paged: number[] = [];
        for (let page = 1; page <= 5; page += 1) {
          paged.push(
            ...(await ids(`?${query}&perPage=7&page=${String(page)}`)),
          );
        }

        expect(new Set(paged).size).toBe(30);
        expect(paged).toEqual(full);
      }
    });
  });

  it.each([
    "?sort=title",
    "?sort=Rating",
    "?sort=rating&order=ASC",
    "?sort=rating&order=up",
    "?sort=",
    "?sort=rating&order=",
    "?sort=rating&sort=createdAt",
    "?sort=rating&order=asc&order=desc",
    "?order=asc",
  ])("rejects %s with 400", async (query) => {
    const res = await agent.get(`/media${query}`);

    expect(res.status).toBe(400);
  });
});

describe("GET /media type filter", () => {
  type Body = {
    items: { title: string; type: string; status: string }[];
    page: number;
    totalItems: number;
    totalPages: number;
  };

  async function get(query: string): Promise<Body> {
    const res = await agent.get(`/media${query}`);
    expect(res.status).toBe(200);
    return res.body as Body;
  }

  async function titles(query: string): Promise<string[]> {
    return (await get(query)).items.map((item) => item.title);
  }

  beforeEach(async () => {
    const items = [
      { title: "Book-1", type: "book" },
      { title: "Book-2-3", type: "book", status: "completed", rating: 3 },
      { title: "Book-3-5", type: "book", status: "completed", rating: 5 },
      { title: "Book-4", type: "book", status: "in_progress" },
      { title: "Book-5-3", type: "book", status: "completed", rating: 3 },
      { title: "Movie-1", type: "movie", status: "completed", rating: 4 },
      { title: "Movie-2", type: "movie" },
      { title: "Series-1", type: "series" },
    ];
    for (const item of items) {
      await agent.post("/media").send(item);
    }
  });

  it.each([
    ["book", 5],
    ["movie", 2],
    ["series", 1],
  ])("lists only items of the type %s", async (type, count) => {
    const body = await get(`?type=${type}`);

    expect(body.items).toHaveLength(count);
    expect(body.items.every((item) => item.type === type)).toBe(true);
    expect(body.totalItems).toBe(count);
  });

  it("counts only the filtered items in the totals", async () => {
    const body = await get("?type=book&perPage=2");

    expect(body).toMatchObject({
      items: [{ title: "Book-5-3" }, { title: "Book-4" }],
      totalItems: 5,
      totalPages: 3,
    });
  });

  it("lists all types without the filter", async () => {
    const body = await get("?perPage=100");

    expect(body.totalItems).toBe(8);
  });

  it("combines with the status filter", async () => {
    expect(await titles("?type=book&status=completed")).toEqual([
      "Book-5-3",
      "Book-3-5",
      "Book-2-3",
    ]);
  });

  it("sorts only the filtered items", async () => {
    expect(await titles("?type=book&sort=rating")).toEqual([
      "Book-3-5",
      "Book-5-3",
      "Book-2-3",
      "Book-4",
      "Book-1",
    ]);
    expect(await titles("?type=book&sort=rating&order=asc")).toEqual([
      "Book-5-3",
      "Book-2-3",
      "Book-3-5",
      "Book-4",
      "Book-1",
    ]);
  });

  it("keeps the order across pages without repeats or gaps", async () => {
    const full = await titles("?type=book&sort=rating");
    const page1 = await titles("?type=book&sort=rating&perPage=2&page=1");
    const page2 = await titles("?type=book&sort=rating&perPage=2&page=2");
    const page3 = await titles("?type=book&sort=rating&perPage=2&page=3");

    expect([...page1, ...page2, ...page3]).toEqual(full);
  });

  it("returns an empty list when no item matches", async () => {
    expect(await get("?type=game")).toMatchObject({
      items: [],
      totalItems: 0,
      totalPages: 0,
    });
    expect(await get("?type=series&status=completed")).toMatchObject({
      items: [],
      totalItems: 0,
      totalPages: 0,
    });
  });

  it("returns an empty list with the totals after the last page", async () => {
    expect(await get("?type=movie&page=5")).toMatchObject({
      items: [],
      page: 5,
      totalItems: 2,
      totalPages: 1,
    });
  });

  it.each(["?type=%20book", "?type=book%20", "?type=%20book%20"])(
    "trims the spaces around the type in %s",
    async (query) => {
      const body = await get(query);

      expect(body.totalItems).toBe(5);
      expect(body.items.every((item) => item.type === "book")).toBe(true);
    },
  );

  it.each([
    "?type=podcast",
    "?type=Book",
    "?type=",
    "?type=%20",
    "?type=%20Book",
    "?type=boo%20k",
    "?type=book&type=movie",
    "?type=book&type=book",
  ])("rejects %s with 400", async (query) => {
    const res = await agent.get(`/media${query}`);

    expect(res.status).toBe(400);
  });

  it("ignores the items of other users", async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Hades", type: "game" });
    await otherAgent.post("/media").send({ title: "Emma", type: "book" });

    expect(await get("?type=game")).toMatchObject({
      items: [],
      totalItems: 0,
    });
    expect((await get("?type=book")).totalItems).toBe(5);
  });
});

describe("another user's items", () => {
  beforeEach(async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Hades", type: "game" });
  });

  it("returns 404 when reading another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 and changes nothing when updating another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({ title: "Mine" });

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.findFirstOrThrow()).toEqual(item);
  });

  it("returns 404 and keeps the item when deleting another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.count()).toBe(1);
  });

  it("lists only the user's own items", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });
});
