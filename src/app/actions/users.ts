"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";

const MAX_PASSWORD_LENGTH = 64;
const MIN_PASSWORD_LENGTH = 6;

type Role = "ADMIN" | "EDITOR";

// ---------- helpers ----------

function parseRole(raw: string): Role | null {
  const role = raw.trim().toUpperCase();
  if (role === "ADMIN" || role === "EDITOR") return role;
  return null;
}

function passwordError(password: string): string | null {
  if (
    password.length < MIN_PASSWORD_LENGTH ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    return `La contrasena debe tener entre ${MIN_PASSWORD_LENGTH} y ${MAX_PASSWORD_LENGTH} caracteres.`;
  }
  return null;
}

// Los formularios son <form action>, asi que el resultado se comunica por
// redireccion: nunca se devuelve un objeto de estado. `redirect` lanza un
// error especial de Next, por eso no se envuelve en try/catch.
function fail(message: string): never {
  redirect(`/admin/users?error=${encodeURIComponent(message)}`);
}

function done(message: string): never {
  revalidatePath("/admin/users");
  redirect(`/admin/users?ok=${encodeURIComponent(message)}`);
}

// ---------- Create user ----------

export async function createUser(formData: FormData): Promise<void> {
  await requireAdmin();

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const role = parseRole(String(formData.get("role") ?? ""));

  if (!role) fail("Rol invalido: use ADMIN o EDITOR.");
  if (!email || !password) {
    fail("Email y contrasena son obligatorios.");
  }
  if (!email.includes("@")) {
    fail("El email no es valido.");
  }
  const pwError = passwordError(password);
  if (pwError) fail(pwError);

  const emailExists = await prisma.user.findUnique({ where: { email } });
  if (emailExists) {
    fail("El email ya esta en uso.");
  }

  const passwordHash = await hashPassword(password);
  await prisma.user.create({
    data: { name: name || null, email, passwordHash, role },
  });

  done("Usuario creado.");
}

// ---------- Update user ----------

export async function updateUser(formData: FormData): Promise<void> {
  await requireAdmin();

  const id = String(formData.get("userId") ?? "");
  if (!id) fail("ID de usuario requerido.");

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const role = parseRole(String(formData.get("role") ?? ""));

  if (!role) fail("Rol invalido: use ADMIN o EDITOR.");
  if (!email || !email.includes("@")) {
    fail("El email no es valido.");
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) fail("El usuario ya no existe.");

  // Impedir dejar el sistema sin ningun ADMIN.
  if (target.role === "ADMIN" && role === "EDITOR") {
    const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
    if (adminCount <= 1) {
      fail("No se puede quitar el ultimo rol ADMIN. Asigna otro ADMIN primero.");
    }
  }

  const emailTaken = await prisma.user.findFirst({
    where: { email, NOT: { id } },
    select: { id: true },
  });
  if (emailTaken) {
    fail("El email ya esta en uso por otro usuario.");
  }

  await prisma.user.update({
    where: { id },
    data: { name: name || null, email, role },
  });

  done("Usuario actualizado.");
}

// ---------- Delete user ----------

export async function deleteUser(formData: FormData): Promise<void> {
  const actor = await requireAdmin();

  const id = String(formData.get("userId") ?? "");
  if (!id) fail("ID de usuario requerido.");

  if (actor.id === id) {
    fail("No puedes eliminar tu propia cuenta.");
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) fail("El usuario ya no existe.");

  if (target.role === "ADMIN") {
    const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
    if (adminCount <= 1) {
      fail("No se puede eliminar el ultimo administrador del sistema.");
    }
  }

  await prisma.user.delete({ where: { id } });
  done("Usuario eliminado.");
}

// ---------- Reset password ----------

export async function resetUserPassword(formData: FormData): Promise<void> {
  await requireAdmin();

  const id = String(formData.get("userId") ?? "");
  if (!id) fail("ID de usuario requerido.");

  const newPassword = String(formData.get("newPassword") ?? "");
  if (!newPassword) fail("La nueva contrasena es obligatoria.");
  const pwError = passwordError(newPassword);
  if (pwError) fail(pwError);

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) fail("El usuario ya no existe.");

  const passwordHash = await hashPassword(newPassword);
  await prisma.user.update({ where: { id }, data: { passwordHash } });

  done("Contrasena actualizada.");
}
