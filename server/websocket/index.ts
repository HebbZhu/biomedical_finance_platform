import { Server as HttpServer } from "http";
import { Server, Socket } from "socket.io";
import { log } from "../observability/logger";

let io: Server | null = null;

export function initWebSocket(server: HttpServer) {
  io = new Server(server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
  });

  io.on("connection", (socket: Socket) => {
    log("info", "websocket_client_connected", {
      socketId: socket.id,
    });

    socket.on("join", (room: string) => {
      socket.join(room);
      log("info", "websocket_client_joined_room", {
        socketId: socket.id,
        room,
      });
    });

    socket.on("leave", (room: string) => {
      socket.leave(room);
      log("info", "websocket_client_left_room", {
        socketId: socket.id,
        room,
      });
    });

    socket.on("disconnect", () => {
      log("info", "websocket_client_disconnected", {
        socketId: socket.id,
      });
    });
  });

  log("info", "websocket_server_initialized");
}

export function getWebSocketServer(): Server {
  if (!io) {
    throw new Error("WebSocket server not initialized");
  }
  return io;
}

export function broadcastToRoom(
  room: string,
  event: string,
  data: Record<string, unknown> | unknown[],
) {
  if (!io) {
    log("warn", "websocket_broadcast_failed", {
      reason: "server_not_initialized",
      room,
      event,
    });
    return;
  }

  io.to(room).emit(event, data);
  log("info", "websocket_broadcast", {
    room,
    event,
  });
}

export function broadcastToAll(
  event: string,
  data: Record<string, unknown> | unknown[],
) {
  if (!io) {
    log("warn", "websocket_broadcast_failed", {
      reason: "server_not_initialized",
      event,
    });
    return;
  }

  io.emit(event, data);
  log("info", "websocket_broadcast_all", {
    event,
  });
}
