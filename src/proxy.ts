import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth/server";

const LOGIN_PATH = "/auth/sign-in";

// Toutes les pages sont protégées, sauf l'accueil et les pages /auth/* (publiques par défaut).
const protect = auth.middleware({
  loginUrl: LOGIN_PATH,
  // /rejoindre est public pour que le lien d'invitation survive à l'étape de connexion.
  publicRoutes: ["/", "/rejoindre"],
});

/**
 * Le middleware de Neon Auth renvoie vers la connexion sans retenir la page demandée (et recopie même sa query).
 * On la lui rajoute dans `redirectTo`, pour que le lien envoyé à un ami le ramène au bon endroit après connexion.
 */
export default async function proxy(request: NextRequest) {
  const response = await protect(request);

  const location = response.headers.get("location");
  if (response.status < 300 || response.status > 399 || !location) return response;

  const target = new URL(location, request.url);
  if (target.origin !== request.nextUrl.origin || target.pathname !== LOGIN_PATH) return response;

  target.search = "";
  target.searchParams.set("redirectTo", request.nextUrl.pathname + request.nextUrl.search);
  response.headers.set("location", target.toString());
  return response;
}

export const config = {
  // Le manifeste et les icônes sont lus par le navigateur sans session : ils restent publics.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest\\.webmanifest|icon|apple-icon).*)"],
};
