// Theme only: the monochrome design has no accent colour choice.
export const COLOR_MODE_KEY = "zameny.color-mode.v1";
export type ColorMode = "dark" | "light";
export function colorMode(value: unknown): ColorMode {
  return value === "dark" ? "dark" : "light";
}
export function applyColorMode(value: ColorMode) {
  document.documentElement.dataset.mode = value;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", value === "light" ? "#faf9f7" : "#121211");
  document.querySelector('meta[name="color-scheme"]')?.setAttribute("content", value);
}
// Runs before paint. A blocked storage must not break the default light theme.
export const themeBootstrap = `try{document.documentElement.dataset.mode=localStorage.getItem(${JSON.stringify(COLOR_MODE_KEY)})==="dark"?"dark":"light"}catch{document.documentElement.dataset.mode="light"}`;
