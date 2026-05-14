import { SkillConfigs, type SkillId } from "../config/GameConfig";

export const SkillIconTextureKeyPrefix = "skill-icon-";
const SkillIconBaseUrl = "/assets/ui/skill-icons";

export interface SkillIconArtConfig {
  readonly skillId: SkillId;
  readonly textureKey: string;
  readonly url: string;
}

export function getSkillIconTextureKey(skillId: SkillId): string {
  return `${SkillIconTextureKeyPrefix}${skillId}`;
}

export function getSkillIconUrl(skillId: SkillId): string {
  return `${SkillIconBaseUrl}/${skillId}.png`;
}

export const SkillIconArtConfigs: readonly SkillIconArtConfig[] = (Object.keys(SkillConfigs) as SkillId[]).map(
  (skillId) => ({
    skillId,
    textureKey: getSkillIconTextureKey(skillId),
    url: getSkillIconUrl(skillId),
  }),
);
