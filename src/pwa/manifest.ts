import tokens from "../styles/tokens.css?raw";

/** Reads a colour custom property from the tokens CSS, so tokens.css stays the only source. */
export function tokenColor(css: string, name: string): string {
  const match = new RegExp(`${name}\\s*:\\s*([^;]+);`).exec(css);
  if (!match?.[1]) throw new Error(`Design token ${name} not found in tokens.css`);
  return match[1].trim();
}

export const themeColor = () => tokenColor(tokens, "--color-accent");

export function buildManifest(css: string = tokens) {
  return {
    name: "Brew",
    short_name: "Brew",
    description: "Coffee brew log",
    start_url: "/admin",
    scope: "/",
    display: "standalone",
    theme_color: tokenColor(css, "--color-accent"),
    background_color: tokenColor(css, "--color-bg"),
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
