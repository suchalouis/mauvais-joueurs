/** N'accepte que des chemins internes (évite les redirections ouvertes). */
export function safeRedirect(value: unknown): string {
  const path = typeof value === "string" ? value : "";
  return path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\") ? path : "/";
}
