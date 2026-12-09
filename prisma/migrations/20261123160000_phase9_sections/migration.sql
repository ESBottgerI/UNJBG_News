-- Fase 9: taxonomia general / facultad / escuela.
-- La tabla Category se conserva como legado; Post.categoryId no se borra.

CREATE TYPE "SectionKind" AS ENUM ('GENERAL', 'FACULTAD', 'ESCUELA');

CREATE TABLE "Section" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "SectionKind" NOT NULL,
    "parentId" TEXT,
    "aliases" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Section_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Section_slug_key" ON "Section"("slug");
CREATE INDEX "Section_kind_sortOrder_idx" ON "Section"("kind", "sortOrder");
CREATE INDEX "Section_parentId_idx" ON "Section"("parentId");

ALTER TABLE "Source" ADD COLUMN "defaultSectionId" TEXT;
CREATE INDEX "Source_defaultSectionId_idx" ON "Source"("defaultSectionId");

ALTER TABLE "Post"
  ADD COLUMN "sectionId" TEXT,
  ADD COLUMN "sectionMethod" TEXT,
  ADD COLUMN "sectionConfidence" DOUBLE PRECISION;

CREATE INDEX "Post_sectionId_status_publishedAt_idx" ON "Post"("sectionId", "status", "publishedAt");

ALTER TABLE "Section"
  ADD CONSTRAINT "Section_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Section"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Source"
  ADD CONSTRAINT "Source_defaultSectionId_fkey" FOREIGN KEY ("defaultSectionId") REFERENCES "Section"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Post"
  ADD CONSTRAINT "Post_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "Section"("id") ON DELETE SET NULL ON UPDATE CASCADE;
