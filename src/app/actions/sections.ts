"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { SectionKind } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/session";
import {
  getSectionPath,
  toSectionSlug,
  type SectionNode,
} from "@/lib/sections/tree";
import { getSectionTree, invalidateSectionCache } from "@/lib/sections/repository";

// Fase 9 — CRUD del arbol de secciones. Las invariantes de jerarquia se
// comprueban aqui y tambien en tests unitarios (src/lib/sections/tree.ts).

const VALID_KINDS: SectionKind[] = ["GENERAL", "FACULTAD", "ESCUELA"];

function refresh() {
  invalidateSectionCache();
  revalidatePath("/admin/sections");
  revalidatePath("/admin/sources");
  revalidatePath("/admin/queue");
  revalidatePath("/admin/posts");
  revalidatePath("/");
  revalidatePath("/general");
  revalidatePath("/varios");
  revalidatePath("/buscar");
}

function toSlug(input: string): string {
  return toSectionSlug(input);
}

function parseAliases(raw: string): string[] {
  return [...new Set(
    raw
      .split(/[,\n]/)
      .map((value) => value.trim())
      .filter(Boolean),
  )];
}

async function validateParent(kind: SectionKind, parentId: string, movingId?: string) {
  const parent = await prisma.section.findUnique({ where: { id: parentId } });
  if (!parent) throw new Error("La seccion padre no existe");

  if (kind === "GENERAL") throw new Error("GENERAL no puede tener padre");
  if (kind === "FACULTAD" && parent.kind !== "GENERAL") {
    throw new Error("Una FACULTAD debe colgar de GENERAL");
  }
  if (kind === "ESCUELA" && parent.kind !== "FACULTAD") {
    throw new Error("Una ESCUELA debe colgar de FACULTAD");
  }

  if (movingId) {
    const tree: SectionNode[] = await getSectionTree({ includeInactive: true });
    const path = getSectionPath(tree, movingId);
    if (path.some((node) => node.id === parentId)) {
      throw new Error("No se puede mover una seccion dentro de si misma");
    }
  }
  return parent;
}

export async function createSection(formData: FormData): Promise<void> {
  await requireAdmin();
  const name = String(formData.get("name") ?? "").trim();
  const kind = String(formData.get("kind") ?? "") as SectionKind;
  const parentId = String(formData.get("parentId") ?? "").trim();
  if (!name || !VALID_KINDS.includes(kind)) {
    throw new Error("Nombre y tipo de seccion validos son obligatorios");
  }
  if (kind !== "GENERAL" && !parentId) {
    throw new Error("Esta seccion requiere una seccion padre");
  }
  if (parentId) await validateParent(kind, parentId);

  const slug = toSlug(String(formData.get("slug") ?? "").trim() || name);
  if (!slug) throw new Error("El slug de la seccion es obligatorio");
  const sortOrder = Number(formData.get("sortOrder") ?? 0) || 0;

  await prisma.section.create({
    data: {
      name,
      slug,
      kind,
      parentId: parentId || null,
      aliases: parseAliases(String(formData.get("aliases") ?? "")),
      sortOrder,
      active: formData.get("active") === "on",
    },
  });

  refresh();
  redirect("/admin/sections");
}

export async function updateSection(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("sectionId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const kind = String(formData.get("kind") ?? "") as SectionKind;
  const parentId = String(formData.get("parentId") ?? "").trim();
  if (!name || !VALID_KINDS.includes(kind)) {
    throw new Error("Nombre y tipo de seccion validos son obligatorios");
  }
  if (kind !== "GENERAL" && !parentId) {
    throw new Error("Esta seccion requiere una seccion padre");
  }
  if (parentId) await validateParent(kind, parentId, id);

  await prisma.section.update({
    where: { id },
    data: {
      name,
      kind,
      parentId: parentId || null,
      aliases: parseAliases(String(formData.get("aliases") ?? "")),
      sortOrder: Number(formData.get("sortOrder") ?? 0) || 0,
      active: formData.get("active") === "on",
    },
  });

  refresh();
  redirect("/admin/sections");
}

export async function deleteSection(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("sectionId") ?? "");
  const [children, posts, sources] = await Promise.all([
    prisma.section.count({ where: { parentId: id } }),
    prisma.post.count({ where: { sectionId: id } }),
    prisma.source.count({ where: { defaultSectionId: id } }),
  ]);
  if (children > 0 || posts > 0 || sources > 0) {
    throw new Error(
      "No se puede borrar una seccion con hijas, noticias o fuentes asignadas",
    );
  }

  await prisma.section.delete({ where: { id } });
  refresh();
  redirect("/admin/sections");
}
