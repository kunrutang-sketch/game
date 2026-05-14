import { describe, expect, it } from "vitest";
import {
  createBiomeRouteIdentityHudState,
  describeBiomeRouteIdentity,
  getEncounterBiomeIdentity,
  getEncounterBiomeIdentityDetailLine,
  getEncounterBiomeIdentityPreviewLine,
  getRunBiomeIdentityLabels,
} from "../BiomeRouteIdentity";

describe("biome route identity", () => {
  it("exposes rainy canal route identity for route preview, recap, and HUD text state", () => {
    const identity = getEncounterBiomeIdentity("rainCanalTown");

    expect(identity).toMatchObject({
      id: "rainCanal",
      nodeId: "rainCanalTown",
      surfaceThemeId: "rainCanal",
      artTargetPath: "public/assets/inbox/image2/biome-rain-canal-town-key-art.png",
    });
    expect(getEncounterBiomeIdentityPreviewLine("rainCanalTown")).toContain("运河捷径");
    expect(getEncounterBiomeIdentityDetailLine("rainCanalTown")).toContain("湿滑窄桥");
    expect(getRunBiomeIdentityLabels(["rainCanalTown", "medicineShop"])).toEqual([identity?.routeLabel]);
    expect(describeBiomeRouteIdentity(["rainCanalTown"])).toBe(identity?.recapLabel);

    const hudState = createBiomeRouteIdentityHudState({
      currentNodeId: null,
      selectedNodeIds: [],
      activeChoiceNodeIds: ["rainCanalTown"],
    });

    expect(hudState).toMatchObject({
      active: true,
      biomeId: "rainCanal",
      surfaceThemeId: "rainCanal",
      previewLabel: expect.stringContaining("市棚绕行"),
      pressureLabel: expect.stringContaining("运河压力"),
      artTargetPath: identity?.artTargetPath,
    });
  });
});
