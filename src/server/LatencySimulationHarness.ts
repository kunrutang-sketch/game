import type { CreateAuthoritativeMatchOptions } from "./AuthoritativeMatch";
import { createAuthoritativeRoom, type AuthoritativeRoom } from "./RoomServer";
import { decodeClientMessage, type ClientToServerMessage, type ServerToClientMessage } from "./Protocol";

export type LatencyResolver<TContext> = number | ((context: TContext) => number);

export interface ClientMessageLatencyContext {
  connectionId: string;
  message: ClientToServerMessage;
  sentAtMs: number;
  order: number;
}

export interface ServerMessageLatencyContext {
  connectionId: string;
  message: ServerToClientMessage;
  sentAtMs: number;
  order: number;
}

export interface LatencySimulationHarnessOptions {
  roomId?: string;
  matchOptions: CreateAuthoritativeMatchOptions;
  clientToServerLatencyMs?: LatencyResolver<ClientMessageLatencyContext>;
  serverToClientLatencyMs?: LatencyResolver<ServerMessageLatencyContext>;
}

export interface LatencySendOptions {
  latencyMs?: number;
  deliveryOrder?: number;
}

export interface LatencySimulationClient {
  connectionId: string;
  messages: ServerToClientMessage[];
}

export interface DeliveredClientMessage {
  connectionId: string;
  type: ClientToServerMessage["type"] | "raw";
  requestId?: string;
  sequence?: number;
  sentAtMs: number;
  deliveredAtMs: number;
  lagMs: number;
}

export interface DeliveredServerMessage {
  connectionId: string;
  type: ServerToClientMessage["type"];
  requestId?: string;
  sentAtMs: number;
  deliveredAtMs: number;
  lagMs: number;
}

type ScheduledClientMessage =
  | {
      kind: "decoded";
      connectionId: string;
      message: ClientToServerMessage;
      sentAtMs: number;
      deliverAtMs: number;
      order: number;
      deliveryOrder: number;
    }
  | {
      kind: "raw";
      connectionId: string;
      raw: string;
      sentAtMs: number;
      deliverAtMs: number;
      order: number;
      deliveryOrder: number;
    };

interface ScheduledServerMessage {
  connectionId: string;
  message: ServerToClientMessage;
  sentAtMs: number;
  deliverAtMs: number;
  order: number;
  deliveryOrder: number;
}

export class LatencySimulationHarness {
  public readonly room: AuthoritativeRoom;
  public nowMs = 0;
  public readonly deliveredClientMessages: DeliveredClientMessage[] = [];
  public readonly deliveredServerMessages: DeliveredServerMessage[] = [];

  private readonly clients = new Map<
    string,
    {
      messages: ServerToClientMessage[];
      onServerMessage?: (message: ServerToClientMessage) => void;
    }
  >();
  private scheduledClientMessages: ScheduledClientMessage[] = [];
  private scheduledServerMessages: ScheduledServerMessage[] = [];
  private nextClientOrder = 1;
  private nextServerOrder = 1;

  public constructor(private readonly options: LatencySimulationHarnessOptions) {
    this.room = createAuthoritativeRoom({
      roomId: options.roomId ?? options.matchOptions.matchId,
      matchOptions: options.matchOptions,
    });
  }

  public connectClient(
    connectionId: string,
    onServerMessage?: (message: ServerToClientMessage) => void,
  ): LatencySimulationClient {
    const client = {
      messages: [] as ServerToClientMessage[],
      onServerMessage,
    };
    this.clients.set(connectionId, client);
    this.room.connectClient(connectionId, (message) => {
      this.enqueueServerMessage(connectionId, message);
    });
    return {
      connectionId,
      messages: client.messages,
    };
  }

  public disconnectClient(connectionId: string): void {
    this.room.disconnectClient(connectionId);
    this.clients.delete(connectionId);
  }

  public sendClientMessage(
    connectionId: string,
    message: ClientToServerMessage,
    sendOptions: LatencySendOptions = {},
  ): ScheduledClientMessage {
    const order = this.nextClientOrder++;
    const context: ClientMessageLatencyContext = {
      connectionId,
      message,
      sentAtMs: this.nowMs,
      order,
    };
    const latencyMs = sendOptions.latencyMs ?? resolveLatencyMs(this.options.clientToServerLatencyMs, context);
    const scheduled: ScheduledClientMessage = {
      kind: "decoded",
      connectionId,
      message,
      sentAtMs: this.nowMs,
      deliverAtMs: this.nowMs + latencyMs,
      order,
      deliveryOrder: sendOptions.deliveryOrder ?? order,
    };
    this.scheduledClientMessages.push(scheduled);
    return scheduled;
  }

  public sendRawClientMessage(
    connectionId: string,
    raw: string,
    sendOptions: LatencySendOptions = {},
  ): ScheduledClientMessage {
    const order = this.nextClientOrder++;
    const decoded = decodeClientMessage(raw);
    const latencyContext =
      decoded.ok === true
        ? {
            connectionId,
            message: decoded.message,
            sentAtMs: this.nowMs,
            order,
          }
        : null;
    const latencyMs =
      sendOptions.latencyMs ??
      (latencyContext ? resolveLatencyMs(this.options.clientToServerLatencyMs, latencyContext) : 0);
    const scheduled: ScheduledClientMessage = {
      kind: "raw",
      connectionId,
      raw,
      sentAtMs: this.nowMs,
      deliverAtMs: this.nowMs + latencyMs,
      order,
      deliveryOrder: sendOptions.deliveryOrder ?? order,
    };
    this.scheduledClientMessages.push(scheduled);
    return scheduled;
  }

  public advanceTime(deltaMs: number): void {
    this.nowMs += Math.max(0, finiteOr(deltaMs, 0));
    this.flushDue();
  }

  public tickRoom(deltaMs: number): void {
    this.room.tick(deltaMs);
    this.flushDue();
  }

  public runFrame(deltaMs: number, roomTickMs = deltaMs): void {
    this.nowMs += Math.max(0, finiteOr(deltaMs, 0));
    this.flushDue();
    this.room.tick(roomTickMs);
    this.flushDue();
  }

  public flushDue(): void {
    while (this.deliverDueClientMessages() || this.deliverDueServerMessages()) {
      /* Keep flushing because delivered client messages can enqueue server responses due at the same simulated time. */
    }
  }

  public getClientMessages(connectionId: string): ServerToClientMessage[] {
    return [...(this.clients.get(connectionId)?.messages ?? [])];
  }

  public drainClientMessages(connectionId: string): ServerToClientMessage[] {
    const client = this.clients.get(connectionId);
    if (!client) return [];
    return client.messages.splice(0, client.messages.length);
  }

  private enqueueServerMessage(connectionId: string, message: ServerToClientMessage): void {
    const order = this.nextServerOrder++;
    const context: ServerMessageLatencyContext = {
      connectionId,
      message,
      sentAtMs: this.nowMs,
      order,
    };
    const latencyMs = resolveLatencyMs(this.options.serverToClientLatencyMs, context);
    this.scheduledServerMessages.push({
      connectionId,
      message,
      sentAtMs: this.nowMs,
      deliverAtMs: this.nowMs + latencyMs,
      order,
      deliveryOrder: order,
    });
  }

  private deliverDueClientMessages(): boolean {
    const due = this.takeDue(this.scheduledClientMessages);
    for (const scheduled of due) {
      if (scheduled.kind === "raw") {
        this.room.handleRawClientMessage(scheduled.connectionId, scheduled.raw);
        this.deliveredClientMessages.push({
          connectionId: scheduled.connectionId,
          type: "raw",
          sentAtMs: scheduled.sentAtMs,
          deliveredAtMs: this.nowMs,
          lagMs: this.nowMs - scheduled.sentAtMs,
        });
      } else {
        this.room.handleClientMessage(scheduled.connectionId, scheduled.message);
        this.deliveredClientMessages.push({
          connectionId: scheduled.connectionId,
          type: scheduled.message.type,
          requestId: scheduled.message.requestId,
          sequence: getClientMessageSequence(scheduled.message),
          sentAtMs: scheduled.sentAtMs,
          deliveredAtMs: this.nowMs,
          lagMs: this.nowMs - scheduled.sentAtMs,
        });
      }
    }
    return due.length > 0;
  }

  private deliverDueServerMessages(): boolean {
    const due = this.takeDue(this.scheduledServerMessages);
    for (const scheduled of due) {
      const client = this.clients.get(scheduled.connectionId);
      if (!client) continue;
      client.messages.push(scheduled.message);
      client.onServerMessage?.(scheduled.message);
      this.deliveredServerMessages.push({
        connectionId: scheduled.connectionId,
        type: scheduled.message.type,
        requestId: getServerMessageRequestId(scheduled.message),
        sentAtMs: scheduled.sentAtMs,
        deliveredAtMs: this.nowMs,
        lagMs: this.nowMs - scheduled.sentAtMs,
      });
    }
    return due.length > 0;
  }

  private takeDue<TScheduled extends { deliverAtMs: number; deliveryOrder: number }>(
    queue: TScheduled[],
  ): TScheduled[] {
    queue.sort((a, b) => a.deliverAtMs - b.deliverAtMs || a.deliveryOrder - b.deliveryOrder);
    const due: TScheduled[] = [];
    while (queue.length > 0 && queue[0].deliverAtMs <= this.nowMs) {
      const item = queue.shift();
      if (item) due.push(item);
    }
    return due;
  }
}

export function createLatencySimulationHarness(options: LatencySimulationHarnessOptions): LatencySimulationHarness {
  return new LatencySimulationHarness(options);
}

function resolveLatencyMs<TContext>(resolver: LatencyResolver<TContext> | undefined, context: TContext): number {
  const value = typeof resolver === "function" ? resolver(context) : resolver;
  return Math.max(0, finiteOr(value, 0));
}

function getClientMessageSequence(message: ClientToServerMessage): number | undefined {
  if (message.type === "join" || message.type === "ping") return undefined;
  return "sequence" in message.payload ? message.payload.sequence : undefined;
}

function getServerMessageRequestId(message: ServerToClientMessage): string | undefined {
  if (message.type === "welcome" || message.type === "pong" || message.type === "error") return message.requestId;
  return undefined;
}

function finiteOr(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
