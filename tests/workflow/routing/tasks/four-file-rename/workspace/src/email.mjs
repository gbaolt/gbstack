import { loadTheme } from "./theme.mjs";

export function emailHeading(name, title) {
  return `<h1 style="color: ${loadTheme(name).text}">${title}</h1>`;
}
