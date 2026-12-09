import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  assignTopic,
  createPost,
  createSource,
  createTopic,
  disconnect,
  prisma,
  resetDatabase,
  unique,
} from "../helpers/db";
import {
  getMostRead,
  getPublishedPost,
  getRelated,
  getTopicBySlug,
  incrementPostViews,
  listPublished,
  listTopics,
  searchPublished,
} from "@/lib/posts";

describe("posts (capa de datos publica)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await disconnect();
  });

  describe("listPublished", () => {
    it("solo devuelve posts PUBLISHED ordenados por fecha", async () => {
      const newest = await createPost({
        title: "Mas nueva",
        publishedAt: new Date("2026-10-20T10:00:00.000Z"),
      });
      const older = await createPost({
        title: "Mas vieja",
        publishedAt: new Date("2026-10-18T10:00:00.000Z"),
      });
      await createPost({ title: "Borrador", status: "DRAFT" });
      await createPost({ title: "Rechazada", status: "REJECTED" });

      const result = await listPublished();

      expect(result.total).toBe(2);
      expect(result.posts.map((p) => p.id)).toEqual([newest.id, older.id]);
      expect(result.page).toBe(1);
      expect(result.pageCount).toBe(1);
    });

    it("pagina los resultados", async () => {
      const posts = [];
      for (let i = 0; i < 5; i++) {
        posts.push(
          await createPost({
            title: unique(`Noticia ${i}`),
            publishedAt: new Date(`2026-10-${20 - i}T10:00:00.000Z`),
          })
        );
      }

      const page1 = await listPublished({ page: 1, pageSize: 2 });
      const page2 = await listPublished({ page: 2, pageSize: 2 });
      const page3 = await listPublished({ page: 3, pageSize: 2 });

      expect(page1.posts.map((p) => p.id)).toEqual([posts[0].id, posts[1].id]);
      expect(page2.posts.map((p) => p.id)).toEqual([posts[2].id, posts[3].id]);
      expect(page3.posts.map((p) => p.id)).toEqual([posts[4].id]);
      expect(page1.pageCount).toBe(3);
      expect(page1.total).toBe(5);
    });

    it("filtra por slug de tema", async () => {
      const deportes = await createTopic({
        name: unique("Deportes"),
        slug: unique("deportes"),
      });
      const otros = await createTopic({
        name: unique("Otros"),
        slug: unique("otros"),
      });
      const a = await createPost({ title: "Deportes 1" });
      const b = await createPost({ title: "Deportes 2" });
      await createPost({ title: "Otros 1" });
      await assignTopic(a.id, deportes.id);
      await assignTopic(b.id, deportes.id);
      await assignTopic((await createPost({ title: "Otros 2" })).id, otros.id);

      const result = await listPublished({ topicSlug: deportes.slug });

      expect(result.total).toBe(2);
      expect(
        result.posts.every((p) =>
          p.topics.some((t) => t.topic.slug === deportes.slug)
        )
      ).toBe(true);
    });

    it("excluye el archivo de Varios de los feeds", async () => {
      await createPost({ title: "Archivada", archived: true });
      await createPost({ title: "Normal" });

      expect((await listPublished()).posts.map((p) => p.title)).toEqual([
        "Normal",
      ]);
      const archived = await listPublished({ archived: true });
      expect(archived.posts.map((p) => p.title)).toEqual(["Archivada"]);
    });

    it("normaliza paginas invalidas a la primera", async () => {
      await createPost({ title: "Unica" });

      await expect(listPublished({ page: 0 }).then((r) => r.page)).resolves.toBe(1);
      await expect(listPublished({ page: -3 }).then((r) => r.page)).resolves.toBe(1);
    });

    it("devuelve un listado vacio sin posts publicados", async () => {
      const result = await listPublished();
      expect(result.posts).toEqual([]);
      expect(result.total).toBe(0);
      expect(result.pageCount).toBe(1);
    });
  });

  describe("getPublishedPost", () => {
    it("devuelve la noticia publicada con temas y fuente", async () => {
      const topic = await createTopic();
      const source = await createSource();
      const post = await createPost({
        title: "Publicada",
        sourceId: source.id,
      });
      await assignTopic(post.id, topic.id);

      const found = await getPublishedPost(post.id);

      expect(found?.id).toBe(post.id);
      expect(found?.topics.map((t) => t.topic.id)).toContain(topic.id);
      expect(found?.source?.id).toBe(source.id);
    });

    it("sirve el detalle archivado (200) para la ficha", async () => {
      const archived = await createPost({
        title: "Archivada",
        archived: true,
      });
      await expect(getPublishedPost(archived.id)).resolves.toMatchObject({
        id: archived.id,
        archived: true,
      });
    });

    it("no expone borradores ni rechazados", async () => {
      const draft = await createPost({ status: "DRAFT" });
      const rejected = await createPost({ status: "REJECTED" });

      await expect(getPublishedPost(draft.id)).resolves.toBeNull();
      await expect(getPublishedPost(rejected.id)).resolves.toBeNull();
      await expect(getPublishedPost("no-existe")).resolves.toBeNull();
    });
  });

  describe("getMostRead", () => {
    it("ordena por visitas y respeta el limite", async () => {
      const low = await createPost({ title: "Pocas", views: 1 });
      const high = await createPost({ title: "Muchas", views: 100 });
      const mid = await createPost({ title: "Medias", views: 50 });
      await createPost({ title: "Borrador", status: "DRAFT", views: 999 });

      const result = await getMostRead(2);

      expect(result.map((p) => p.id)).toEqual([high.id, mid.id]);
      expect(result.map((p) => p.id)).not.toContain(low.id);
    });
  });

  describe("getRelated", () => {
    it("devuelve publicadas de la misma seccion excluyendo la actual", async () => {
      const section = await prisma.section.create({
        data: {
          slug: unique("rel-sec"),
          name: "Seccion relacionada",
          kind: "GENERAL",
        },
      });
      const sectionId = section.id;
      const current = await createPost({ sectionId });
      const related = await createPost({ sectionId });
      await createPost({ sectionId, status: "DRAFT" });
      await createPost({ status: "PUBLISHED" });

      const result = await getRelated([sectionId], current.id);

      expect(result.map((p) => p.id)).toEqual([related.id]);
    });
  });

  describe("searchPublished", () => {
    it("encuentra posts publicados y respeta el estado", async () => {
      const match = await createPost({
        title: "Universidad Nacional de Tacna",
        bodyHtml: "<p>Noticia regional</p>",
      });
      await createPost({
        title: "Universidad Nacional en borrador",
        status: "DRAFT",
      });

      const result = await searchPublished("universidad");

      expect(result.map((p) => p.id)).toEqual([match.id]);
    });

    it("excluye los posts archivados de la busqueda", async () => {
      await createPost({
        title: "Universidad archivada",
        bodyHtml: "<p>Contenido del archivo</p>",
        archived: true,
      });

      await expect(searchPublished("archivada")).resolves.toEqual([]);
    });

    it("devuelve vacio con consultas muy cortas o sin coincidencias", async () => {
      await createPost({ title: "Universidad Nacional de Tacna" });

      await expect(searchPublished("u")).resolves.toEqual([]);
      await expect(searchPublished("   ")).resolves.toEqual([]);
      await expect(searchPublished("zzzzz")).resolves.toEqual([]);
    });

    it("no falla con signos de la consulta del usuario", async () => {
      await createPost({ title: "Noticia sobre Tacna" });

      await expect(searchPublished('Tacna & "comillas" (x)')).resolves.toEqual(
        []
      );
    });
  });

  describe("temas y visitas", () => {
    it("lista temas activos ordenados y busca por slug", async () => {
      const zeta = await createTopic({
        name: unique("Zeta"),
        slug: unique("zeta"),
      });
      const alfa = await createTopic({
        name: unique("Alfa"),
        slug: unique("alfa"),
      });

      const all = await listTopics();
      const ids = all.map((t) => t.id);
      expect(ids).toContain(alfa.id);
      expect(ids).toContain(zeta.id);
      expect(ids.indexOf(alfa.id)).toBeLessThan(ids.indexOf(zeta.id));

      const found = await getTopicBySlug(alfa.slug);
      expect(found?.name).toBe(alfa.name);
      await expect(getTopicBySlug("no-existe")).resolves.toBeNull();
    });

    it("incrementa las visitas y no falla con ids inexistentes", async () => {
      const post = await createPost();

      await incrementPostViews(post.id);
      await incrementPostViews(post.id);

      const updated = await prisma.post.findUniqueOrThrow({
        where: { id: post.id },
      });
      expect(updated.views).toBe(2);
      await expect(incrementPostViews("no-existe")).resolves.toBeUndefined();
    });
  });
});
