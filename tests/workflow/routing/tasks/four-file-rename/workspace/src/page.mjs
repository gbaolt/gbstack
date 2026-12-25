import { loadTheme } from "./theme.mjs";

export function pageStyle(name) {
  const { background, text } = loadTheme(name);
  return `background: ${background}; color: ${text}`;
}
