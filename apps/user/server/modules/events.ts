// Tiny event bus bridging REST mutations to Socket.IO clients.
// server.ts attaches the Socket.IO instance; routers emit through here.

import type { Server } from 'socket.io';

let io: Server | null = null;

export function attachSocketIo(instance: Server): void {
  io = instance;
}

export function emitPlatform(event: string, payload: unknown): void {
  io?.emit(event, payload);
}
