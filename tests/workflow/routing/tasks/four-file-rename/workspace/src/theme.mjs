const themes = new Map([
  ["light", { background: "white", text: "black" }],
  ["dark", { background: "black", text: "white" }],
]);

export function loadTheme(name) {
  return themes.get(name) ?? themes.get("light");
}
