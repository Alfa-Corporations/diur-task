import { io, type Socket } from "socket.io-client";

let socket: Socket | null = null;

export interface RealtimeChange {
  entityType: string;
  action: "create" | "update" | "delete";
  entity?: unknown;
  userId?: string;
}

/** Ejecuta la operacion local de connectRealtime y documenta su uso en el proyecto. */
export function connectRealtime(onChange: (event: RealtimeChange) => void): () => void {
  if (socket) {
    socket.off("data:changed");
  } else {
    const baseUrl =
      import.meta.env.DEV
        ? window.location.origin
        : (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/api\/v1\/?$/, "") ||
          window.location.origin;
    socket = io(baseUrl, {
      transports: ["websocket", "polling"],
      withCredentials: true,
    });
  }

  socket.on("data:changed", onChange);
  return () => socket?.off("data:changed", onChange);
}
