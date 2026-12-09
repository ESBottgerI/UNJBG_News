-- Fase 10: temas como eje transversal, archivado de Varios y retirada de
-- Post.categoryId / Category (legado de la Fase 9).

CREATE TYPE "TopicMethod" AS ENUM ('MANUAL', 'RULE', 'MODEL');

CREATE TABLE "Topic" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "aliases" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Topic_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Topic_slug_key" ON "Topic"("slug");
CREATE UNIQUE INDEX "Topic_name_key" ON "Topic"("name");
CREATE INDEX "Topic_active_sortOrder_idx" ON "Topic"("active", "sortOrder");

CREATE TABLE "PostTopic" (
    "postId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "method" "TopicMethod" NOT NULL,
    "confidence" DOUBLE PRECISION,
    "assignedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PostTopic_pkey" PRIMARY KEY ("postId", "topicId")
);

CREATE INDEX "PostTopic_topicId_postId_idx" ON "PostTopic"("topicId", "postId");

ALTER TABLE "Post" ADD COLUMN "archived" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX "Post_archived_status_publishedAt_idx" ON "Post"("archived", "status", "publishedAt");

ALTER TABLE "PostTopic"
  ADD CONSTRAINT "PostTopic_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PostTopic"
  ADD CONSTRAINT "PostTopic_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "Topic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Temas iniciales (dato de referencia). data/topics.json sigue siendo la
-- fuente editable que `topics:seed` re-aplica; esto garantiza que las bases
-- nuevas (test/e2e incluidas) tengan el mismo conjunto desde la migracion.
INSERT INTO "Topic" ("id", "slug", "name", "description", "aliases", "sortOrder", "active", "createdAt", "updatedAt") VALUES
  ('topic-academico', 'academico', 'Académico', 'Docencia, cursos, evaluaciones y gestión académica.', ARRAY['academico','docencia','clases','cursos','estudios','formacion academica','evaluacion','examenes','grados academicos','titulos'], 10, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('topic-investigacion', 'investigacion', 'Investigación', 'Proyectos, publicaciones y actividad científica.', ARRAY['investigacion','ciencia','cientifico','paper','articulo cientifico','proyecto de investigacion','laboratorio','patente','publicacion','tesis'], 20, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('topic-admision', 'admision', 'Admisión', 'Postulación, matrícula e ingreso a la universidad.', ARRAY['admision','inscripcion','matricula','postulacion','convocatoria de admision','examen de admision','ingreso universitario','becas'], 30, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('topic-deportes', 'deportes', 'Deportes', 'Actividad deportiva y competencias.', ARRAY['deportes','deporte','futbol','basquet','voley','atletismo','torneo','campeonato','gimnasio','natacion'], 40, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('topic-cultura', 'cultura', 'Cultura', 'Arte, música, literatura y eventos culturales.', ARRAY['cultura','cultural','arte','artes','musica','teatro','danza','exposicion','festival','literatura'], 50, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('topic-extension', 'extension', 'Extensión', 'Proyección social y responsabilidad universitaria.', ARRAY['extension','extension universitaria','responsabilidad social','voluntariado','proyeccion social','servicio a la comunidad','capacitacion externa'], 60, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('topic-salud', 'salud', 'Salud', 'Salud pública, medicina y bienestar.', ARRAY['salud','salud publica','medicina','hospital','paciente','epidemiologia','vacunacion','nutricion','enfermeria','odontologia'], 70, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('topic-internacional', 'internacional', 'Internacional', 'Cooperación, movilidad y relaciones internacionales.', ARRAY['internacional','extranjero','exterior','cooperacion internacional','movilidad','intercambio','convenio internacional'], 80, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("slug") DO NOTHING;

-- Retirada del eje de categorias heredado. La Fase 9 ya dejo 0 usos vivos:
-- las URLs /seccion/* redirigen por Section y el pipeline clasifica por tema.
ALTER TABLE "Post" DROP CONSTRAINT "Post_categoryId_fkey";
DROP INDEX "Post_categoryId_idx";
ALTER TABLE "Post" DROP COLUMN "categoryId";
DROP TABLE "Category";
