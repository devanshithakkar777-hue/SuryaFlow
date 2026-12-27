/** Read on the server and written in the browser, so it cannot live in a client file. */
export const THEME_COOKIE = "suryaflow-theme";

export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];

/** Light unless the person chose otherwise: it suits offices and phones in the sun. */
export const parseTheme = (value: string | undefined): Theme => THEMES.find((theme) => theme === value) ?? "light";
