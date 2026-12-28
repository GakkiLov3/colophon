export function layoutTab(route: string): string {
  const root = route.split("/")[0] ?? "";
  if (root === "" || root === "overview") return "overview";
  if (["profile", "posts", "notes", "site", "history", "theme", "projects"].includes(root)) return root;
  return "overview";
}

export function mainClassName(route: string): string {
  return layoutTab(route) === "overview" ? "main main--wide" : "main";
}
