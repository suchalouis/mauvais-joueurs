import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth/server";
import { GUEST_COOKIE } from "@/lib/guest-cookie";

/** Page qui propose de se connecter ou de continuer sans compte. */
const WELCOME_PATH = "/bienvenue";

// Toutes les pages demandent un joueur (compte ou invité), sauf l'accueil, /bienvenue, /auth/* et /rejoindre.
const protect = auth.middleware({
  loginUrl: WELCOME_PATH,
  // /rejoindre est public pour que le lien d'invitation survive au choix « compte ou invité ».
  publicRoutes: ["/", "/rejoindre"],
});

/**
 * Le middleware de Neon Auth ne connaît que les comptes. Deux ajouts :
 * - un navigateur qui a un cookie invité passe (chaque page revérifie le joueur avec getCurrentPlayer) ;
 * - sinon, la page demandée est ajoutée dans `redirectTo` (le middleware l'oublie), pour qu'un lien
 *   envoyé à un ami le ramène au bon endroit après son choix.
 */
export default async function proxy(request: NextRequest) {
  const response = await protect(request);

  const location = response.headers.get("location");
  if (response.status < 300 || response.status > 399 || !location) return response;

  const target = new URL(location, request.url);
  if (target.origin !== request.nextUrl.origin || target.pathname !== WELCOME_PATH) return response;

  if (request.cookies.has(GUEST_COOKIE)) {
    const pass = NextResponse.next();
    // Garde les cookies que le middleware voulait poser (session de compte expirée qu'il efface, par exemple).
    for (const cookie of response.headers.getSetCookie()) pass.headers.append("Set-Cookie", cookie);
    return pass;
  }

  target.search = "";
  target.searchParams.set("redirectTo", request.nextUrl.pathname + request.nextUrl.search);
  response.headers.set("location", target.toString());
  return response;
}

export const config = {
  // Le manifeste et les icônes sont lus par le navigateur sans session : ils restent publics.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest\\.webmanifest|icon|apple-icon).*)"],
};
