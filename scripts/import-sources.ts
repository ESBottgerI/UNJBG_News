import "../src/lib/env";
import { readFileSync } from "node:fs";
import {
  Prisma,
  type SectionKind,
  type SourceStatus,
  type SourceType,
} from "@prisma/client";
import { prisma } from "../src/lib/prisma";
import {
  buildSectionTree,
  findSectionBySlug,
  toSectionSlug,
  type FlatSection,
  type SectionNode,
} from "../src/lib/sections/tree";

// Fase 9 — Importador idempotente de la lista de fuentes.
//
//   npm run sources:import -- --file=data/sources-fase-9.csv --dry-run
//   npm run sources:import -- --file=data/sources-fase-9.csv
//   npm run sources:import -- --file=data/sources-fase-9.csv --create-sections
//   npm run sources:import -- --update=all
//
// Upsert por (name, type). Por defecto solo completa campos vacios
// (--update=missing) o no toca fuentes existentes; --update=all sobreescribe.

type CsvRow = {
  nombre: string;
  tipo: SourceType;
  url: string | null;
  seccion: string;
  autopublish: boolean;
  intervalo_min: number | null;
  notas: string;
};

const VALID_TYPES: SourceType[] = ["WEB", "FACEBOOK", "RSS", "WHATSAPP"];

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const clean = text.replace(/^\uFEFF/, "");

  for (let index = 0; index < clean.length; index++) {
    const char = clean[index];
    if (quoted) {
      if (char === '"' && clean[index + 1] === '"') {
        field += '"';
        index++;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (field || row.length > 0) {
    row.push(field.replace(/\r$/, ""));
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ""));
}

function parseRows(file: string): CsvRow[] {
  const [header, ...lines] = parseCsv(readFileSync(file, "utf8"));
  const expected = [
    "nombre",
    "tipo",
    "url",
    "seccion",
    "autopublicar",
    "intervalo_min",
    "notas",
  ];
  if (!header || expected.some((key, i) => header[i]?.trim() !== key)) {
    throw new Error(`CSV invalido: se esperaba cabecera ${expected.join(",")}`);
  }

  return lines.map((cells, index) => {
    const [nombre, tipo, url, seccion, autopublicar, intervalo, notas] = cells;
    const normalizedType = String(tipo ?? "").trim().toUpperCase() as SourceType;
    if (!VALID_TYPES.includes(normalizedType)) {
      throw new Error(`fila ${index + 2}: tipo invalido ${tipo}`);
    }
    const minutes = Number(intervalo);
    return {
      nombre: String(nombre ?? "").trim(),
      tipo: normalizedType,
      url: String(url ?? "").trim() || null,
      seccion: String(seccion ?? "").trim() || "general",
      autopublish: /^(si|sí|true|1)$/i.test(String(autopublicar ?? "").trim()),
      intervalo_min: Number.isFinite(minutes) && minutes > 0 ? minutes : null,
      notas: String(notas ?? "").trim(),
    };
  });
}

async function loadTree(): Promise<SectionNode[]> {
  const rows: FlatSection[] = await prisma.section.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      kind: true,
      parentId: true,
      aliases: true,
      sortOrder: true,
      active: true,
    },
  });
  return buildSectionTree(rows);
}

function resolveSectionPath(tree: SectionNode[], path: string): SectionNode | null {
  const parts = path.split("/").map((p) => toSectionSlug(p)).filter(Boolean);
  if (parts.length === 0) return findSectionBySlug(tree, "general");

  // El CSV escribe rutas relativas a la taxonomia publica
  // (`facultad/escuela`), pero en el arbol las facultades cuelgan de
  // `general`. El primer segmento se busca en todo el arbol y los demas
  // se descienden desde el nodo encontrado.
  let found: SectionNode | null = findSectionBySlug(tree, parts[0]);
  if (!found) return null;
  for (const part of parts.slice(1)) {
    found = found.children.find((node) => node.slug === part) ?? null;
    if (!found) return null;
  }
  return found;
}

async function ensureSectionPath(path: string): Promise<string> {
  const parts = path.split("/").map((p) => toSectionSlug(p)).filter(Boolean);
  let parentId: string | null = null;

  for (let depth = 0; depth < parts.length; depth++) {
    const slug = parts[depth];
    const existing = await prisma.section.findUnique({ where: { slug } });
    if (existing) {
      parentId = existing.id;
      continue;
    }

    const kind: SectionKind =
      depth === 0 ? (slug === "general" || slug === "varios" ? "GENERAL" : "FACULTAD") : "ESCUELA";
    const count = await prisma.section.count({ where: { parentId } });
    const name = slug
      .split("-")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
    const createdId: string = (
      await prisma.section.create({
        data: { slug, name, kind, parentId, sortOrder: (count + 1) * 10 },
        select: { id: true },
      })
    ).id;
    parentId = createdId;
  }

  const section = parentId
    ? await prisma.section.findUnique({ where: { id: parentId } })
    : null;
  if (!section) throw new Error(`no se pudo crear la seccion ${path}`);
  return section.id;
}

function configFor(row: CsvRow): Prisma.InputJsonValue {
  if (row.tipo === "FACEBOOK") {
    return { maxItems: 25, scrolls: 14 };
  }
  if (row.tipo === "WEB") {
    const uuid = row.url?.match(/\/([0-9a-f-]{36})\/?$/i)?.[1];
    if (uuid && row.url?.includes("unjbg.edu.pe")) {
      return { adapter: "unjbg", sectionId: uuid, maxItems: 20 };
    }
    return { adapter: "sitemap", sitemapPath: "/sitemap.xml", maxItems: 20, requestDelayMs: 250 };
  }
  return {};
}

function statusFor(row: CsvRow): SourceStatus {
  return /no oficial|alumnos/i.test(row.notas) ? "PAUSED" : "ACTIVE";
}

function changed(existing: Record<string, unknown>, key: string, value: unknown): boolean {
  return JSON.stringify(existing[key]) !== JSON.stringify(value);
}

async function main() {
  const args = process.argv.slice(2);
  const flag = (name: string) => args.includes(name);
  const value = (name: string, fallback: string) => {
    const index = args.findIndex((arg) => arg.startsWith(`${name}=`));
    return index >= 0 ? args[index].slice(name.length + 1) : fallback;
  };

  const file = value("--file", "data/sources-fase-9.csv");
  const dryRun = flag("--dry-run");
  const createSections = flag("--create-sections");
  const updateMode = value("--update", "missing");
  if (!["missing", "all"].includes(updateMode)) {
    throw new Error("--update debe ser missing o all");
  }

  const rows = parseRows(file);
  let tree = await loadTree();
  const report = { created: 0, updated: 0, unchanged: 0, errors: 0 };

  for (const row of rows) {
    try {
      const section = resolveSectionPath(tree, row.seccion);
      if (!section && createSections) {
        if (!dryRun) await ensureSectionPath(row.seccion);
        console.log(`  seccion nueva: ${row.seccion}`);
        report.updated++;
        continue;
      }
      if (!section) {
        throw new Error(`seccion no encontrada: ${row.seccion}`);
      }

      const config = configFor(row);
      const data = {
        name: row.nombre,
        url: row.url,
        config,
        autopublish: row.autopublish,
        status: statusFor(row),
        pollIntervalMinutes: row.intervalo_min,
        defaultSectionId: section.id,
      };

      // Las fuentes WEB ya sembradas tienen nombres sin el sufijo "(WEB)":
      // si coinciden por URL, se actualizan en vez de crear un duplicado.
      const existing =
        (await prisma.source.findUnique({
          where: { name_type: { name: row.nombre, type: row.tipo } },
        })) ??
        (row.url
          ? await prisma.source.findFirst({ where: { url: row.url } })
          : null);

      if (!existing) {
        if (!dryRun) await prisma.source.create({ data: { type: row.tipo, ...data } });
        console.log(`+ crear ${row.nombre} [${row.tipo}] -> ${row.seccion}`);
        report.created++;
        continue;
      }

      const current = {
        name: existing.name,
        url: existing.url,
        config: existing.config,
        autopublish: existing.autopublish,
        status: existing.status,
        pollIntervalMinutes: existing.pollIntervalMinutes,
        defaultSectionId: existing.defaultSectionId,
      };
      const patch: Record<string, unknown> = {};
      for (const [key, next] of Object.entries(data)) {
        const previous = current[key as keyof typeof current];
        const empty = previous === null || previous === undefined || previous === "";
        if (!changed(current, key, next)) continue;
        if (updateMode === "all" || (updateMode === "missing" && empty)) {
          patch[key] = next;
        }
      }

      if (Object.keys(patch).length === 0) {
        console.log(`= sin cambios ${row.nombre}`);
        report.unchanged++;
      } else {
        if (!dryRun) {
          await prisma.source.update({
            where: { id: existing.id },
            data: patch as Prisma.SourceUpdateInput,
          });
        }
        console.log(`~ actualizar ${row.nombre}: ${Object.keys(patch).join(", ")}`);
        report.updated++;
      }
    } catch (error) {
      report.errors++;
      console.error(`! ${row.nombre}: ${error instanceof Error ? error.message : error}`);
    }
  }

  console.log(
    `\nResumen (${dryRun ? "dry-run" : "escritura"}): ${rows.length} filas · ` +
      `${report.created} creadas · ${report.updated} actualizadas · ` +
      `${report.unchanged} sin cambios · ${report.errors} errores`,
  );
  if (report.errors > 0) process.exitCode = 1;
  if (!dryRun && report.created + report.updated > 0) tree = await loadTree();
  void tree;
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
