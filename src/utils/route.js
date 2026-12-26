// Hash routes, because GitHub Pages answers any other path with a 404 on reload.
//   #/     the home page (also "" and its section anchors, e.g. #explore)
//   #/app  the workbench
export const ROUTES = { home: "#/", app: "#/app" };

export function pageOf(hash) {
  return /^#\/app\/?$/.test(hash) ? "app" : "home";
}
