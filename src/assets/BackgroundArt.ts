export interface ArenaBackgroundEntry {
  id: string;
  key: string;
  url: string;
  width: number;
  height: number;
}

export interface ArenaBackgroundFrameEntry extends ArenaBackgroundEntry {
  timeOfDay: TimeOfDayId;
}

export const TimeOfDaySequence = ["dawn", "noon", "dusk", "night", "deepNight"] as const;
export type TimeOfDayId = (typeof TimeOfDaySequence)[number];

export const TimeOfDayLabels: Record<TimeOfDayId, string> = {
  dawn: "破晓",
  noon: "正午",
  dusk: "黄昏",
  night: "夜晚",
  deepNight: "深夜",
};

export const TimeOfDayStageDurationMs = 18_000;
export const TimeOfDayFadeMs = 1_200;

export const ArenaBackgroundEntries = [
  {
    id: "bambooArena",
    key: "arena_background_bamboo_arena",
    url: "/assets/backgrounds/wuxia-bamboo-arena-bg.png",
    width: 1422,
    height: 1106,
  },
  {
    id: "forgeFoundry",
    key: "arena_background_forge_foundry",
    url: "/assets/backgrounds/reserve/wuxia-forge-foundry-bg.png",
    width: 1402,
    height: 1122,
  },
  {
    id: "lotusMarsh",
    key: "arena_background_lotus_marsh",
    url: "/assets/backgrounds/reserve/wuxia-lotus-marsh-bg.png",
    width: 1402,
    height: 1122,
  },
  {
    id: "ancientTombCavern",
    key: "arena_background_ancient_tomb_cavern",
    url: "/assets/backgrounds/reserve/wuxia-ancient-tomb-cavern-bg.png",
    width: 1402,
    height: 1122,
  },
  {
    id: "cloudMonastery",
    key: "arena_background_cloud_monastery",
    url: "/assets/backgrounds/reserve/wuxia-cloud-monastery-bg.png",
    width: 1425,
    height: 1104,
  },
  {
    id: "desertBorderPass",
    key: "arena_background_desert_border_pass",
    url: "/assets/backgrounds/reserve/wuxia-desert-border-pass-bg.png",
    width: 1402,
    height: 1122,
  },
  {
    id: "rainyCanalTown",
    key: "arena_background_rainy_canal_town",
    url: "/assets/backgrounds/reserve/wuxia-rainy-canal-town-bg.png",
    width: 1444,
    height: 1089,
  },
  {
    id: "autumnTemple",
    key: "arena_background_autumn_temple",
    url: "/assets/backgrounds/reserve/wuxia-autumn-temple-bg.png",
    width: 1402,
    height: 1122,
  },
  {
    id: "snowMoonLake",
    key: "arena_background_snow_moon_lake",
    url: "/assets/backgrounds/reserve/wuxia-snow-moon-lake-bg.png",
    width: 1416,
    height: 1111,
  },
  {
    id: "peachBlossomValley",
    key: "arena_background_peach_blossom_valley",
    url: "/assets/backgrounds/reserve/wuxia-peach-blossom-valley-bg.png",
    width: 1402,
    height: 1122,
  },
  {
    id: "nightMarketDock",
    key: "arena_background_night_market_dock",
    url: "/assets/backgrounds/reserve/wuxia-night-market-dock-bg.png",
    width: 1402,
    height: 1122,
  },
  {
    id: "moonlitRooftops",
    key: "arena_background_moonlit_rooftops",
    url: "/assets/backgrounds/reserve/wuxia-moonlit-rooftops-bg.png",
    width: 1467,
    height: 1072,
  },
  {
    id: "thunderCliff",
    key: "arena_background_thunder_cliff",
    url: "/assets/backgrounds/reserve/wuxia-thunder-cliff-bg.png",
    width: 1401,
    height: 1123,
  },
  {
    id: "burnedBambooTrap",
    key: "arena_background_burned_bamboo_trap",
    url: "/assets/backgrounds/reserve/wuxia-burned-bamboo-trap-bg.png",
    width: 1426,
    height: 1103,
  },
  {
    id: "whiteJadePalace",
    key: "arena_background_white_jade_palace",
    url: "/assets/backgrounds/reserve/wuxia-white-jade-palace-bg.png",
    width: 1418,
    height: 1109,
  },
  {
    id: "poisonMiasmaSwamp",
    key: "arena_background_poison_miasma_swamp",
    url: "/assets/backgrounds/reserve/wuxia-poison-miasma-swamp-bg.png",
    width: 1402,
    height: 1122,
  },
  {
    id: "starObservatory",
    key: "arena_background_star_observatory",
    url: "/assets/backgrounds/reserve/wuxia-star-observatory-bg.png",
    width: 1402,
    height: 1122,
  },
  {
    id: "karstRiverbank",
    key: "arena_background_karst_riverbank",
    url: "/assets/backgrounds/reserve/wuxia-karst-riverbank-bg.png",
    width: 1402,
    height: 1122,
  },
  {
    id: "teaMountainTerrace",
    key: "arena_background_tea_mountain_terrace",
    url: "/assets/backgrounds/reserve/wuxia-tea-mountain-terrace-bg.png",
    width: 1402,
    height: 1122,
  },
  {
    id: "huizhouWatersideCourtyard",
    key: "arena_background_huizhou_waterside_courtyard",
    url: "/assets/backgrounds/reserve/wuxia-huizhou-waterside-courtyard-bg.png",
    width: 1440,
    height: 1092,
  },
  {
    id: "waterfallMountainPool",
    key: "arena_background_waterfall_mountain_pool",
    url: "/assets/backgrounds/reserve/wuxia-waterfall-mountain-pool-bg.png",
    width: 1480,
    height: 1062,
  },
  {
    id: "riversideAcademy",
    key: "arena_background_riverside_academy",
    url: "/assets/backgrounds/reserve/wuxia-riverside-academy-bg.png",
    width: 1402,
    height: 1122,
  },
  {
    id: "riceTerraceVillage",
    key: "arena_background_rice_terrace_village",
    url: "/assets/backgrounds/reserve/wuxia-rice-terrace-village-bg.png",
    width: 1421,
    height: 1107,
  },
  {
    id: "suzhouClassicalGarden",
    key: "arena_background_suzhou_classical_garden",
    url: "/assets/backgrounds/reserve/wuxia-suzhou-classical-garden-bg.png",
    width: 1402,
    height: 1122,
  },
  {
    id: "taoistPineCloudPlatform",
    key: "arena_background_taoist_pine_cloud_platform",
    url: "/assets/backgrounds/reserve/wuxia-taoist-pine-cloud-platform-bg.png",
    width: 1448,
    height: 1086,
  },
  {
    id: "riverBendReedIsland",
    key: "arena_background_river_bend_reed_island",
    url: "/assets/backgrounds/reserve/wuxia-river-bend-reed-island-bg.png",
    width: 1402,
    height: 1122,
  },
  {
    id: "westLakeCauseway",
    key: "arena_background_west_lake_causeway",
    url: "/assets/backgrounds/reserve/wuxia-west-lake-causeway-bg.png",
    width: 1407,
    height: 1118,
  },
] as const satisfies readonly ArenaBackgroundEntry[];

export type ArenaBackgroundId = (typeof ArenaBackgroundEntries)[number]["id"];

export const PublicDemoArenaBackgroundIds = [
  "karstRiverbank",
  "desertBorderPass",
  "snowMoonLake",
  "rainyCanalTown",
  "cloudMonastery",
  "ancientTombCavern",
  "poisonMiasmaSwamp",
] as const satisfies readonly ArenaBackgroundId[];

export const DefaultBambooArenaBackgroundId: ArenaBackgroundId = "karstRiverbank";
export const DefaultFrostArenaBackgroundId: ArenaBackgroundId = "snowMoonLake";

export function getArenaBackground(id: ArenaBackgroundId) {
  const entry = ArenaBackgroundEntries.find((background) => background.id === id);
  if (!entry) {
    throw new Error(`Unknown arena background: ${id}`);
  }
  return entry;
}

export function getArenaBackgroundTimeFrame(id: ArenaBackgroundId, timeOfDay: TimeOfDayId): ArenaBackgroundFrameEntry {
  const background = getArenaBackground(id);
  const assetTimeOfDay = timeOfDay === "noon" ? "dawn" : timeOfDay;

  return {
    ...background,
    key: `${background.key}_${assetTimeOfDay}`,
    url: `/assets/backgrounds/time/${id}/${id}-${assetTimeOfDay}.webp`,
    timeOfDay,
  };
}

export function getArenaBackgroundTimeFrames(id: ArenaBackgroundId): ArenaBackgroundFrameEntry[] {
  return TimeOfDaySequence.map((timeOfDay) => getArenaBackgroundTimeFrame(id, timeOfDay));
}

export function getStartupArenaBackgroundTimeFrames(id: ArenaBackgroundId): ArenaBackgroundFrameEntry[] {
  const frames = [getArenaBackgroundTimeFrame(id, "dawn"), getArenaBackgroundTimeFrame(id, "noon")];
  const seenKeys = new Set<string>();
  return frames.filter((frame) => {
    if (seenKeys.has(frame.key)) return false;
    seenKeys.add(frame.key);
    return true;
  });
}

export function getDeferredArenaBackgroundTimeFrames(id: ArenaBackgroundId): ArenaBackgroundFrameEntry[] {
  const startupKeys = new Set(getStartupArenaBackgroundTimeFrames(id).map((frame) => frame.key));
  return getArenaBackgroundTimeFrames(id).filter((frame) => !startupKeys.has(frame.key));
}

export function getPublicDemoLoadingBackgrounds(): ArenaBackgroundFrameEntry[] {
  return PublicDemoArenaBackgroundIds.map((id) => getArenaBackgroundTimeFrame(id, "dawn"));
}
