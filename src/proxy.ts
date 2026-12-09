import { auth } from "@/lib/auth/server";

// Toutes les pages sont protégées, sauf l'accueil et les pages /auth/* (publiques par défaut).
export default auth.middleware({
  loginUrl: "/auth/sign-in",
  // /rejoindre est public pour que le lien d'invitation survive à l'étape de connexion.
  publicRoutes: ["/", "/rejoindre"],
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
