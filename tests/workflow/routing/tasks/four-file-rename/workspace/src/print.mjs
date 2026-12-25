import { loadTheme } from "./theme.mjs";

export function printsOnDarkPaper(name) {
  return loadTheme(name).background === "black";
}
