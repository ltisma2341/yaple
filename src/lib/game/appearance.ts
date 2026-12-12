/** Looks a Premium player can pick. They only change colours and tile shape, never the game. */
export const THEMES = [
  { id: "navy", label: "Navy", hue: 266 },
  { id: "violet", label: "Violet", hue: 300 },
  { id: "teal", label: "Teal", hue: 215 },
  { id: "ember", label: "Ember", hue: 30 },
] as const;

export const TILE_STYLES = [
  { id: "classic", label: "Classic" },
  { id: "round", label: "Round" },
  { id: "sharp", label: "Sharp" },
  { id: "keycap", label: "Keycap" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];
export type TileStyleId = (typeof TILE_STYLES)[number]["id"];
export type Appearance = { theme: ThemeId; tileStyle: TileStyleId };

export const DEFAULT_APPEARANCE: Appearance = { theme: "navy", tileStyle: "classic" };

/** Turns saved or submitted values into a known look; anything unknown falls back to the default. */
export function parseAppearance(
  theme: string | null | undefined,
  tileStyle: string | null | undefined,
): Appearance {
  return {
    theme: THEMES.find((item) => item.id === theme)?.id ?? DEFAULT_APPEARANCE.theme,
    tileStyle:
      TILE_STYLES.find((item) => item.id === tileStyle)?.id ?? DEFAULT_APPEARANCE.tileStyle,
  };
}

/** The look a player sees: their saved choice on Premium, the standard look otherwise. */
export function appearanceFor(
  premium: boolean,
  saved: { theme: string | null; tileStyle: string | null } | null,
): Appearance {
  if (!premium || !saved) return DEFAULT_APPEARANCE;
  return parseAppearance(saved.theme, saved.tileStyle);
}
