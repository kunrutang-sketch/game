import { PlayerArtVariants, type PlayerArtVariantId } from "../assets/PlayerArt";
import { RandomSkillPool } from "../combat/SkillLoadout";
import { SkillConfigs, type EnemyKind, type SkillId } from "../config/GameConfig";
import type { EncounterNodeId } from "./EncounterConfig";
import { NightlordList, type NightlordId } from "./NightlordConfig";
import { NightlordTrialList } from "./NightlordTrials";

type DevPanelAction = {
  label: string;
  title?: string;
  run: () => string | Promise<string | void> | void;
};

const EnemyActions: Array<{ label: string; kind: EnemyKind; x: number; y: number }> = [
  { label: "刀匪", kind: "raider", x: 86, y: 0 },
  { label: "莽汉", kind: "brute", x: 106, y: 0 },
  { label: "弓手", kind: "archer", x: 142, y: -28 },
  { label: "刺客", kind: "assassin", x: 88, y: 54 },
];

const NightlordButtonLabels: Record<NightlordId, string> = {
  inkBlade: "墨刃",
  bloodMoonGeneral: "血月",
  emptyTempleAbbot: "空寺",
};

const RouteEchoPresets: Array<{ label: string; routeNodeIds: EncounterNodeId[] }> = [
  { label: "清空", routeNodeIds: [] },
  { label: "快线", routeNodeIds: ["ferryCrossing", "graveField", "mountainStronghold"] },
  { label: "重压", routeNodeIds: ["oldTemple", "oreCave", "medicineShop"] },
  { label: "构筑", routeNodeIds: ["nightMarket", "hundredTrades", "graveField"] },
];

export function installDevTestPanel() {
  if (typeof document === "undefined" || document.getElementById("ink-wuxia-dev-panel")) return;

  let selectedSkillId: SkillId = RandomSkillPool[0];
  let selectedNightlordId: NightlordId = NightlordList[0].id;
  let selectedRouteNodeIds: EncounterNodeId[] = RouteEchoPresets[0].routeNodeIds;

  const root = document.createElement("div");
  root.id = "ink-wuxia-dev-panel";
  Object.assign(root.style, {
    position: "fixed",
    right: "14px",
    bottom: "14px",
    zIndex: "10000",
    fontFamily: "Microsoft YaHei, PingFang SC, Arial, sans-serif",
    color: "#e9dfc9",
    pointerEvents: "auto",
  });

  const toggle = document.createElement("button");
  toggle.textContent = "调试";
  Object.assign(toggle.style, buttonStyle("#2a241f", "#e9dfc9"));

  const panel = document.createElement("div");
  Object.assign(panel.style, {
    display: "none",
    width: "360px",
    maxHeight: "min(74vh, 720px)",
    overflowY: "auto",
    marginTop: "8px",
    padding: "10px",
    background: "rgba(26, 23, 20, 0.94)",
    border: "1px solid rgba(229, 220, 198, 0.35)",
    borderRadius: "8px",
    boxShadow: "0 10px 26px rgba(0, 0, 0, 0.28)",
  });

  const status = document.createElement("div");
  status.textContent = "就绪";
  Object.assign(status.style, {
    marginTop: "8px",
    fontSize: "12px",
    lineHeight: "16px",
    color: "#c7b895",
    minHeight: "16px",
    whiteSpace: "pre-wrap",
  });

  panel.appendChild(
    createSection(
      "流程",
      [
        { label: "1-1", run: () => runTestTool((tool) => tool.startWave(1, 1), "开始 1-1") },
        { label: "1-2", run: () => runTestTool((tool) => tool.startWave(1, 2), "开始 1-2") },
        { label: "1-3", run: () => runTestTool((tool) => tool.startWave(1, 3), "开始 1-3") },
        { label: "首领", run: () => runTestTool((tool) => tool.startWave(4, 4), "开始首领战") },
        { label: "重置战斗", run: () => runTestTool((tool) => tool.resetBattle(), "战斗已重置") },
        { label: "重置构筑", run: () => runTestTool((tool) => tool.resetBuild(), "构筑已重置") },
      ],
      status,
    ),
  );

  panel.appendChild(
    createSection(
      "角色",
      PlayerArtVariants.map((variant) => ({
        label: getRoleButtonLabel(variant.id),
        title: variant.label,
        run: () => runTestTool((tool) => tool.selectPlayerVariant(variant.id), `已选择 ${variant.label}`),
      })),
      status,
    ),
  );

  panel.appendChild(
    createSection(
      "秘籍",
      RandomSkillPool.map((skillId) => ({
        label: getSkillButtonLabel(skillId),
        title: `${SkillConfigs[skillId].label} / ${skillId}`,
        run: () => {
          selectedSkillId = skillId;
          return runTestTool((tool) => tool.equipRandomSkill(skillId), `已装备${SkillConfigs[skillId].label}`);
        },
      })),
      status,
    ),
  );

  panel.appendChild(
    createSection(
      "升级所选",
      [
        {
          label: "1级",
          run: () =>
            runTestTool((tool) => tool.setSkillLevel(selectedSkillId, 1), `${SkillConfigs[selectedSkillId].label} 1级`),
        },
        {
          label: "2级",
          run: () =>
            runTestTool((tool) => tool.setSkillLevel(selectedSkillId, 2), `${SkillConfigs[selectedSkillId].label} 2级`),
        },
        {
          label: "3级",
          run: () =>
            runTestTool((tool) => tool.setSkillLevel(selectedSkillId, 3), `${SkillConfigs[selectedSkillId].label} 3级`),
        },
        { label: "摘要", run: () => runTestTool((tool) => tool.getBuildSummary(), "构筑摘要") },
      ],
      status,
    ),
  );

  panel.appendChild(
    createSection(
      "敌人",
      [
        { label: "清场", run: () => runTestTool((tool) => tool.clearEnemies(), "敌人已清除") },
        { label: "小队", run: () => runTestTool((tool) => tool.spawnBaselineEnemyGroup(), "已生成基础敌群") },
        ...EnemyActions.map((entry) => ({
          label: entry.label,
          run: () => runTestTool((tool) => tool.spawnEnemy(entry.kind, entry.x, entry.y), `已生成${entry.label}`),
        })),
      ],
      status,
    ),
  );

  panel.appendChild(
    createSection(
      "夜主",
      [
        ...NightlordList.map((nightlord) => ({
          label: NightlordButtonLabels[nightlord.id],
          title: nightlord.label,
          run: () => {
            selectedNightlordId = nightlord.id;
            return runTestTool(
              (tool) => tool.spawnNightlord(selectedNightlordId, selectedRouteNodeIds, 3),
              `已生成${nightlord.label}`,
            );
          },
        })),
        ...RouteEchoPresets.map((preset) => ({
          label: preset.label,
          title: preset.routeNodeIds.join(" / ") || "无路线回响",
          run: () => {
            selectedRouteNodeIds = preset.routeNodeIds;
            return runTestTool(
              (tool) => tool.spawnNightlord(selectedNightlordId, selectedRouteNodeIds, 3),
              `路线回响：${preset.label}`,
            );
          },
        })),
      ],
      status,
    ),
  );

  panel.appendChild(
    createSection(
      "试炼",
      NightlordTrialList.map((trial) => ({
        label: trial.buttonLabel,
        title: `${trial.label} / ${trial.intentLabel}`,
        run: () => {
          selectedNightlordId = trial.nightlordId;
          selectedRouteNodeIds = [...trial.routeNodeIds];
          return runTestTool((tool) => tool.startNightlordTrial(trial.id), `试炼：${trial.label}`);
        },
      })),
      status,
    ),
  );

  panel.appendChild(
    createSection(
      "首领调试",
      [
        { label: "一阶", run: () => runTestTool((tool) => tool.setBossPhase(1), "首领一阶") },
        { label: "二阶", run: () => runTestTool((tool) => tool.setBossPhase(2), "首领二阶") },
        { label: "三阶", run: () => runTestTool((tool) => tool.setBossPhase(3), "首领三阶") },
        { label: "四阶", run: () => runTestTool((tool) => tool.setBossPhase(4), "首领四阶") },
        { label: "绝招", run: () => runTestTool((tool) => tool.forceBossSpecial(), "强制首领绝招") },
        {
          label: "摘要",
          run: () => runTestTool((tool) => tool.getNightlordDebugSummary(), "夜主调试摘要"),
        },
      ],
      status,
    ),
  );

  panel.appendChild(
    createSection(
      "报告",
      [
        { label: "奖励", run: () => copyLabReport("copySkillRewardSimulation", "getSkillRewardSimulationSummary") },
        {
          label: "信物",
          run: () => copyLabReport("copyRunTreasureDropSimulation", "getRunTreasureDropSimulationSummary"),
        },
        { label: "联动", run: () => copyLabReport("copySkillSynergyBalance", "getSkillSynergyBalanceSummary") },
        {
          label: "角色",
          run: () => copyLabReport("copyCharacterFixedSkillBaseline", "getCharacterFixedSkillBaselineSummary"),
        },
        { label: "美术", run: () => copyLabReport("copyArtAssetSpec", "getArtAssetSpecSummary") },
      ],
      status,
    ),
  );
  panel.appendChild(status);

  toggle.addEventListener("click", () => {
    panel.style.display = panel.style.display === "none" ? "block" : "none";
  });

  root.appendChild(toggle);
  root.appendChild(panel);
  document.body.appendChild(root);
}

function createSection(title: string, actions: readonly DevPanelAction[], status: HTMLElement): HTMLElement {
  const section = document.createElement("div");
  Object.assign(section.style, {
    marginBottom: "8px",
  });

  const label = document.createElement("div");
  label.textContent = title;
  Object.assign(label.style, {
    margin: "2px 0 6px",
    fontSize: "12px",
    color: "#a09882",
  });
  section.appendChild(label);

  const row = document.createElement("div");
  Object.assign(row.style, {
    display: "flex",
    flexWrap: "wrap",
    gap: "6px",
  });
  for (const action of actions) {
    const button = document.createElement("button");
    button.textContent = action.label;
    if (action.title) button.title = action.title;
    Object.assign(button.style, buttonStyle("#3a342f", "#e9dfc9"));
    button.addEventListener("click", () => {
      void runPanelAction(action, status);
    });
    row.appendChild(button);
  }
  section.appendChild(row);
  return section;
}

async function runPanelAction(action: DevPanelAction, status: HTMLElement) {
  try {
    const result = await action.run();
    status.textContent = typeof result === "string" && result.length > 0 ? result.slice(0, 160) : "完成";
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : "失败";
  }
}

function runTestTool(run: (tool: NonNullable<Window["__inkWuxiaTest"]>) => string | void, message: string): string {
  const tool = window.__inkWuxiaTest;
  if (!tool) return "测试工具不可用";
  const result = run(tool);
  return typeof result === "string" ? result : message;
}

async function copyLabReport(
  copyMethod: keyof NonNullable<Window["__inkWuxiaLab"]>,
  summaryMethod: keyof NonNullable<Window["__inkWuxiaLab"]>,
): Promise<string> {
  const lab = window.__inkWuxiaLab;
  if (!lab) return "实验工具不可用";
  const copy = lab[copyMethod];
  if (typeof copy === "function") await copy();
  const summary = lab[summaryMethod];
  return typeof summary === "function" ? String(summary()).split("\n")[0] : "已复制";
}

function getRoleButtonLabel(id: PlayerArtVariantId): string {
  switch (id) {
    case "default":
      return "剑客";
    case "female":
      return "女侠";
    case "monk":
      return "武僧";
    case "nun":
      return "师太";
    case "tangmen":
      return "唐门";
    case "wudu":
      return "五毒";
  }
}

function getSkillButtonLabel(skillId: SkillId): string {
  const label = SkillConfigs[skillId].label;
  return label.length > 4 ? label.slice(0, 4) : label;
}

function buttonStyle(background: string, color: string): Partial<CSSStyleDeclaration> {
  return {
    border: "1px solid rgba(229, 220, 198, 0.28)",
    borderRadius: "6px",
    background,
    color,
    padding: "6px 8px",
    fontSize: "12px",
    lineHeight: "14px",
    cursor: "pointer",
  };
}
