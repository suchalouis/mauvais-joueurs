"use server";

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";

export type AuthFormState = { error?: string; email?: string; name?: string };

/** N'accepte que des chemins internes (évite les redirections ouvertes). */
function safeRedirect(value: FormDataEntryValue | null): string {
  const path = typeof value === "string" ? value : "";
  return path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\") ? path : "/";
}

function translate(message: string | undefined, fallback: string): string {
  const m = (message ?? "").toLowerCase();
  if (m.includes("invalid email or password") || m.includes("invalid password")) return "E-mail ou mot de passe incorrect.";
  if (m.includes("already exists") || m.includes("already registered")) return "Un compte existe déjà avec cet e-mail.";
  if (m.includes("password too short") || m.includes("too short")) return "Le mot de passe doit faire au moins 8 caractères.";
  if (m.includes("invalid email")) return "Adresse e-mail invalide.";
  return message ? `${fallback} (${message})` : fallback;
}

export async function signInAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Renseigne ton e-mail et ton mot de passe.", email };

  const { error } = await auth.signIn.email({ email, password });
  if (error) return { error: translate(error.message, "Connexion impossible."), email };

  redirect(safeRedirect(formData.get("redirectTo")));
}

export async function signUpAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!name) return { error: "Choisis un pseudo.", email, name };
  if (password.length < 8) return { error: "Le mot de passe doit faire au moins 8 caractères.", email, name };

  const { error } = await auth.signUp.email({ name, email, password });
  if (error) return { error: translate(error.message, "Inscription impossible."), email, name };

  redirect(safeRedirect(formData.get("redirectTo")));
}

export async function signOutAction() {
  await auth.signOut();
  redirect("/");
}
