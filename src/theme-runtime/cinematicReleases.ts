import {approvedThemeRelease, ARROW_SLUG, ARROW_NAME, KUROMI_SLUG, STARS_SLUG, STARS_V2_RELEASE, BIRTHDAY_SLUG, BIRTHDAY_NAME, BIRTHDAY_V2_RELEASE, LOVE_ME_SLUG, LOVE_ME_NAME, RAIN_SLUG, RED_SCARF_SLUG, RAIN_NAME, RED_SCARF_NAME, themeDisplayName} from '../theme-management/displayNames.ts';
import {runtimeId} from '../theme-management/runtimeSlots.ts';
import {ARROW_V2_RELEASE,RAIN_V5_RELEASE,RED_SCARF_V3_RELEASE,themePolishRelease,themePost05Release} from '../theme-management/displayNames.ts';
const previousKuromiVersions = import.meta.env?.VITE_KUROMI_LOVE_METER_VERSIONS;

export const cinematicThemes = {
  [ARROW_SLUG]: {
    kind: 'arrow', name: ARROW_NAME, directory: 'v1', versions: undefined,
  },
  [KUROMI_SLUG]: {
    kind: 'kuromi', name: themeDisplayName(KUROMI_SLUG,'Kromi'), directory: 'final-handoff',
    versions: import.meta.env?.VITE_KUROMI_FINAL_HANDOFF_VERSIONS,
  },
  [STARS_SLUG]: {
    kind: 'stars', name: themeDisplayName(STARS_SLUG,'Stars'), directory: 'original-upgrade',
    versions: import.meta.env?.VITE_STARS_ORIGINAL_UPGRADE_VERSIONS,
  },
  [BIRTHDAY_SLUG]: {
    kind: 'birthday', name: BIRTHDAY_NAME, directory: 'original-upgrade',
    versions: import.meta.env?.VITE_BIRTHDAY_ORIGINAL_UPGRADE_VERSIONS,
  },
  [LOVE_ME_SLUG]: {
    kind: 'love', name: LOVE_ME_NAME, directory: 'v4',
    versions: import.meta.env?.VITE_DO_YOU_LOVE_ME_V4_VERSIONS,
  },
  [RAIN_SLUG]: {
    kind: 'rain', name: RAIN_NAME, directory: 'v4-5',
    versions: import.meta.env?.VITE_RAIN_V45_VERSIONS,
  },
  [RED_SCARF_SLUG]: {
    kind: 'scarf', name: RED_SCARF_NAME, directory: 'v2',
    versions: import.meta.env?.VITE_RED_SCARF_V2_VERSIONS,
  },
} as const;
export type CinematicSlug = keyof typeof cinematicThemes;

export function isCinematicSlug(slug?: string): slug is CinematicSlug {
  return !!slug && Object.hasOwn(cinematicThemes, slug);
}

export function releaseMatches(version: string | undefined, allowlist: string | undefined) {
  return !!version && runtimeId.test(version)
    && (allowlist ?? '').split(',').some(item => item.trim().toLowerCase() === version.toLowerCase());
}

export function cinematicGiftRelease(slug?: string, version?: string, releases?: Partial<Record<CinematicSlug,string>>) {
  if (!isCinematicSlug(slug)) return;
  if (releaseMatches(version, releases ? releases[slug] : cinematicThemes[slug].versions) ||
      (!releases && slug === KUROMI_SLUG && releaseMatches(version, previousKuromiVersions))) return slug;
}

export function pinnedCinematicRelease(slug?:string,version?:string,release?:string){
  if(isCinematicSlug(slug)&&approvedThemeRelease(slug,release))return slug;
  return cinematicGiftRelease(slug,version);
}

export function cinematicDirectory(slug: CinematicSlug, version?: string,
  final = cinematicThemes[KUROMI_SLUG].versions, previous = previousKuromiVersions) {
  if (slug === KUROMI_SLUG && !releaseMatches(version, final) && releaseMatches(version, previous)) return 'love-meter';
  return cinematicThemes[slug].directory;
}

export function cinematicSourceDirectory(slug:CinematicSlug, version?:string, release?:string) {
  if(release&&(release===themePolishRelease(slug)||release===themePost05Release(slug)))return release;
  if(slug===STARS_SLUG&&release===STARS_V2_RELEASE)return STARS_V2_RELEASE;
  if(slug===BIRTHDAY_SLUG&&release===BIRTHDAY_V2_RELEASE)return BIRTHDAY_V2_RELEASE;
  if(slug===ARROW_SLUG&&release===ARROW_V2_RELEASE)return ARROW_V2_RELEASE;
  if(slug===RAIN_SLUG&&release===RAIN_V5_RELEASE)return RAIN_V5_RELEASE;
  if(slug===RED_SCARF_SLUG&&release===RED_SCARF_V3_RELEASE)return RED_SCARF_V3_RELEASE;
  return cinematicDirectory(slug,release?undefined:version);
}

export function localCinematicPreview(slug?: string) {
  return isCinematicSlug(slug) && import.meta.env?.DEV
    && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
}
