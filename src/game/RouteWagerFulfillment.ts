import type { RouteWagerCommitmentId, RouteWagerPreview } from "./RouteChoicePreview";

export type RouteWagerFulfillmentStatus = "pending" | "fulfilled";

export interface RouteWagerFulfillmentItem {
  id: RouteWagerCommitmentId;
  label: string;
  pendingLabel: string;
  fulfilledLabel: string;
  status: RouteWagerFulfillmentStatus;
}

export interface RouteWagerChecklistItem {
  id: RouteWagerCommitmentId;
  marker: "✓" | "·";
  label: string;
  statusLabel: string;
  status: RouteWagerFulfillmentStatus;
}

export interface RouteWagerRecord {
  key: string;
  encounterIndex: number;
  routeLabel: string;
  stakeLabel: string;
  consequenceLabel: string;
  promiseLabel: string;
  items: RouteWagerFulfillmentItem[];
}

export interface RouteWagerFulfillmentFlags {
  highRiskReward?: boolean;
  rareInsightBias?: boolean;
  nightlordSealRewrite?: boolean;
  nightlordStable?: boolean;
  rareEventReward?: boolean;
  supplyRecovery?: boolean;
  routeGrowth?: boolean;
}

export function createRouteWagerRecord(input: {
  encounterIndex: number;
  routeLabel: string;
  wager: RouteWagerPreview;
}): RouteWagerRecord | null {
  if (!input.wager.active || input.wager.commitments.length === 0) return null;

  return {
    key: `${input.encounterIndex}:${input.routeLabel}`,
    encounterIndex: input.encounterIndex,
    routeLabel: input.routeLabel,
    stakeLabel: input.wager.stakeLabel,
    consequenceLabel: input.wager.consequenceLabel,
    promiseLabel: input.wager.promiseLabel,
    items: input.wager.commitments.map((commitment) => ({
      ...commitment,
      status: "pending",
    })),
  };
}

export function fulfillRouteWagerRecord(record: RouteWagerRecord, flags: RouteWagerFulfillmentFlags): RouteWagerRecord {
  return {
    ...record,
    items: record.items.map((item) =>
      isCommitmentFulfilled(item.id, flags)
        ? {
            ...item,
            status: "fulfilled",
          }
        : item,
    ),
  };
}

export function formatRouteWagerSettlementLabel(record: RouteWagerRecord): string {
  return `${record.routeLabel}赌约：${formatRouteWagerItems(record)}`;
}

export function formatRouteWagerCompactLabel(record: RouteWagerRecord): string {
  return formatRouteWagerItems(record);
}

export function getRouteWagerChecklistItems(record: RouteWagerRecord): RouteWagerChecklistItem[] {
  return record.items.map((item) => ({
    id: item.id,
    marker: item.status === "fulfilled" ? "✓" : "·",
    label: item.label,
    statusLabel: item.status === "fulfilled" ? item.fulfilledLabel : item.pendingLabel,
    status: item.status,
  }));
}

function formatRouteWagerItems(record: RouteWagerRecord): string {
  return getRouteWagerChecklistItems(record)
    .map((item) => `${item.marker} ${item.statusLabel}`)
    .join(" / ");
}

function isCommitmentFulfilled(id: RouteWagerCommitmentId, flags: RouteWagerFulfillmentFlags): boolean {
  switch (id) {
    case "highRiskReward":
      return flags.highRiskReward === true;
    case "rareInsightBias":
      return flags.rareInsightBias === true;
    case "nightlordSealRewrite":
      return flags.nightlordSealRewrite === true;
    case "nightlordStable":
      return flags.nightlordStable === true;
    case "rareEventReward":
      return flags.rareEventReward === true;
    case "supplyRecovery":
      return flags.supplyRecovery === true;
    case "routeGrowth":
      return flags.routeGrowth === true;
  }
}
