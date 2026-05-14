import type { NightlordId } from "./NightlordConfig";
import type { EnemyKind } from "../config/GameConfig";

export interface DefeatContext {
  defeatedBy: DefeatSource;
  nightlordId?: NightlordId;
  enemyKind?: EnemyKind;
  healthRatio: number;
  survivalTimeMs: number;
  waveNumber?: number;
  lastRouteChoice?: string;
}

export type DefeatSource = "nightlord" | "boss" | "elite" | "enemy" | "circle" | "unknown";

export interface DefeatNarrative {
  title: string;
  story: string;
  recommendation: string;
}

export function generateDefeatNarrative(context: DefeatContext): DefeatNarrative {
  switch (context.defeatedBy) {
    case "nightlord":
      return generateNightlordDefeatNarrative(context);
    case "boss":
      return generateBossDefeatNarrative(context);
    case "elite":
      return generateEliteDefeatNarrative(context);
    case "enemy":
      return generateEnemyDefeatNarrative(context);
    case "circle":
      return generateCircleDefeatNarrative(context);
    default:
      return generateUnknownDefeatNarrative(context);
  }
}

function generateNightlordDefeatNarrative(context: DefeatContext): DefeatNarrative {
  const nightlordNames: Record<NightlordId, string> = {
    inkBlade: "墨刃夜枭",
    bloodMoonGeneral: "血月将军",
    emptyTempleAbbot: "空寺住持",
  };

  const nightlordName = context.nightlordId ? nightlordNames[context.nightlordId] : "夜主";

  const stories = [
    `剑气未及出鞘，墨影已吞噬了最后一盏灯火。\n${nightlordName}的利爪撕碎了你的守势。`,
    `夜色如潮，${nightlordName}的身影在黑暗中若隐若现。\n你的剑终究未能斩破这无尽的长夜。`,
    `${nightlordName}的力量远超你的想象。\n这一夜，你见证了真正的黑暗。`,
  ];

  const recommendations = [
    "下次该走古寺磨砺格挡，或以云步拉开距离。",
    "选择更多防御类顿悟，提升生存能力。",
    "完美弹反是对抗夜主的关键，多加练习。",
  ];

  return {
    title: `败于${nightlordName}`,
    story: stories[Math.floor(Math.random() * stories.length)],
    recommendation: recommendations[Math.floor(Math.random() * recommendations.length)],
  };
}

function generateBossDefeatNarrative(_context: DefeatContext): DefeatNarrative {
  const stories = [
    "精英的利刃比你想象的更加锋利。\n这一战，你低估了对手的实力。",
    "强敌当前，你的准备还不够充分。\n但每一次失败都是成长的阶梯。",
    "精英之所以为精英，是因为他们经历了无数战斗。\n你也会成为这样的强者。",
  ];

  const recommendations = [
    "提升输出能力，快速击破精英的防御。",
    "选择攻击类顿悟，增强伤害输出。",
    "利用完美弹反创造反击机会。",
  ];

  return {
    title: "败于精英之手",
    story: stories[Math.floor(Math.random() * stories.length)],
    recommendation: recommendations[Math.floor(Math.random() * recommendations.length)],
  };
}

function generateEliteDefeatNarrative(context: DefeatContext): DefeatNarrative {
  return generateBossDefeatNarrative(context);
}

function generateEnemyDefeatNarrative(_context: DefeatContext): DefeatNarrative {
  const stories = [
    "蚁多咬死象。\n你被敌人的数量优势压制了。",
    "江湖险恶，稍有不慎便会命丧黄泉。\n这一次，你大意了。",
    "敌人虽弱，但群起而攻之时，也足以致命。",
  ];

  const recommendations = [
    "提升清场能力，选择范围伤害类顿悟。",
    "注意走位，避免被敌人包围。",
    "合理使用技能，快速清理小怪。",
  ];

  return {
    title: "败于敌群围攻",
    story: stories[Math.floor(Math.random() * stories.length)],
    recommendation: recommendations[Math.floor(Math.random() * recommendations.length)],
  };
}

function generateCircleDefeatNarrative(_context: DefeatContext): DefeatNarrative {
  const stories = [
    "墨影吞噬了一切。\n你未能在黑夜降临前完成使命。",
    "夜色如潮水般涌来，你的脚步终究慢了一步。",
    "黑夜不会等待任何人。\n这一次，你没能跑赢时间。",
  ];

  const recommendations = [
    "提升移动速度，选择身法类顿悟。",
    "规划好路线，不要在安全区外停留太久。",
    "快速清理敌人，不要恋战。",
  ];

  return {
    title: "败于黑夜吞噬",
    story: stories[Math.floor(Math.random() * stories.length)],
    recommendation: recommendations[Math.floor(Math.random() * recommendations.length)],
  };
}

function generateUnknownDefeatNarrative(_context: DefeatContext): DefeatNarrative {
  return {
    title: "败北",
    story: "这一夜，你的旅程到此为止。\n但江湖路还很长，下次会更好。",
    recommendation: "总结经验，调整策略，再次挑战。",
  };
}

export function getDefeatSourceFromContext(
  killedByNightlord: boolean,
  killedByBoss: boolean,
  killedByElite: boolean,
  killedByCircle: boolean,
): DefeatSource {
  if (killedByNightlord) return "nightlord";
  if (killedByBoss) return "boss";
  if (killedByElite) return "elite";
  if (killedByCircle) return "circle";
  return "enemy";
}
