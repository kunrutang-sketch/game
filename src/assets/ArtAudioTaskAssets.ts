export type TaskSpritesheetConfig = {
  key: string;
  url: string;
  animationKey: string;
  frameWidth: number;
  frameHeight: number;
  frameCount: number;
  frameRate: number;
  repeat: number;
};

export type TaskImageConfig = {
  key: string;
  url: string;
};

export const TaskSpritesheets = {
  EnemyRangeRing: {
    key: "vfx_enemy_range_ring",
    url: "/assets/vfx/enemy_range_ring.png",
    animationKey: "vfx_enemy_range_ring_breathe",
    frameWidth: 64,
    frameHeight: 64,
    frameCount: 2,
    frameRate: 6,
    repeat: -1,
  },
  AttackArcSlash: {
    key: "vfx_attack_arc_slash",
    url: "/assets/vfx/attack_arc_slash.png",
    animationKey: "vfx_attack_arc_slash_flash",
    frameWidth: 128,
    frameHeight: 128,
    frameCount: 2,
    frameRate: 18,
    repeat: 0,
  },
  SkillRangePreview: {
    key: "vfx_skill_range_preview",
    url: "/assets/vfx/skill_range_preview.png",
    animationKey: "vfx_skill_range_preview_breathe",
    frameWidth: 128,
    frameHeight: 128,
    frameCount: 2,
    frameRate: 8,
    repeat: -1,
  },
  SkillSealBell: {
    key: "ui_skill_seal_bell",
    url: "/assets/ui/integration/skill_seal_bell.png",
    animationKey: "ui_skill_seal_bell_break",
    frameWidth: 32,
    frameHeight: 32,
    frameCount: 2,
    frameRate: 12,
    repeat: 0,
  },
} satisfies Record<string, TaskSpritesheetConfig>;

export const TaskImages = {
  UltimateSwordQi: {
    key: "vfx_ultimate_sword_qi",
    url: "/assets/vfx/ultimate_sword_qi.png",
  },
  UltimateGroundCrack: {
    key: "vfx_ultimate_ground_crack",
    url: "/assets/vfx/ultimate_ground_crack.png",
  },
  UltimateShockwaveRing: {
    key: "vfx_ultimate_shockwave_ring",
    url: "/assets/vfx/ultimate_shockwave_ring.png",
  },
  UltimateDragonPierceLine: {
    key: "vfx_ultimate_dragon_pierce_line",
    url: "/assets/vfx/ultimate_dragon_pierce_line.png",
  },
  UltimateStarSpark: {
    key: "vfx_ultimate_star_spark",
    url: "/assets/vfx/ultimate_star_spark.png",
  },
  UltimateHiddenWeapon: {
    key: "vfx_ultimate_hidden_weapon",
    url: "/assets/vfx/ultimate_hidden_weapon.png",
  },
  UltimateWebOverlay: {
    key: "vfx_ultimate_web_overlay",
    url: "/assets/vfx/ultimate_web_overlay.png",
  },
  UltimateGuParticle: {
    key: "vfx_ultimate_gu_particle",
    url: "/assets/vfx/ultimate_gu_particle.png",
  },
  UltimateVenomBurstRing: {
    key: "vfx_ultimate_venom_burst_ring",
    url: "/assets/vfx/ultimate_venom_burst_ring.png",
  },
  UltimateMercifulLightColumn: {
    key: "vfx_ultimate_merciful_light_column",
    url: "/assets/vfx/ultimate_merciful_light_column.png",
  },
  UltimateHealParticle: {
    key: "vfx_ultimate_heal_particle",
    url: "/assets/vfx/ultimate_heal_particle.png",
  },
  BloodGuardRing: {
    key: "vfx_blood_guard_ring",
    url: "/assets/vfx/blood_guard_ring.png",
  },
  EmptyTempleBell: {
    key: "vfx_empty_temple_bell",
    url: "/assets/vfx/empty_temple_bell.png",
  },
  ClutchVignette: {
    key: "ui_clutch_vignette",
    url: "/assets/ui/integration/clutch_vignette.png",
  },
  RunRecapPanelBg: {
    key: "ui_run_recap_panel_bg",
    url: "/assets/ui/recap/run_recap_panel_bg.png",
  },
  GradeS: {
    key: "ui_grade_s",
    url: "/assets/ui/recap/grade-S.png",
  },
  GradeA: {
    key: "ui_grade_a",
    url: "/assets/ui/recap/grade-A.png",
  },
  GradeB: {
    key: "ui_grade_b",
    url: "/assets/ui/recap/grade-B.png",
  },
  GradeC: {
    key: "ui_grade_c",
    url: "/assets/ui/recap/grade-C.png",
  },
  ChainIron: {
    key: "ui_chain_iron",
    url: "/assets/ui/integration/chain-iron.png",
  },
  ChainSteel: {
    key: "ui_chain_steel",
    url: "/assets/ui/integration/chain-steel.png",
  },
  ChainDiamond: {
    key: "ui_chain_diamond",
    url: "/assets/ui/integration/chain-diamond.png",
  },
} satisfies Record<string, TaskImageConfig>;

export const AllTaskSpritesheets = Object.values(TaskSpritesheets);
export const StartupTaskSpritesheets = [
  TaskSpritesheets.SkillSealBell,
] as const satisfies readonly TaskSpritesheetConfig[];
export const DeferredCombatTaskSpritesheets = [
  TaskSpritesheets.EnemyRangeRing,
  TaskSpritesheets.AttackArcSlash,
  TaskSpritesheets.SkillRangePreview,
] as const satisfies readonly TaskSpritesheetConfig[];
export const AllTaskImages = Object.values(TaskImages);
