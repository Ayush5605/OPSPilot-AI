import { io } from "socket.io-client";

const [, , token, wsId] = process.argv;
const socket = io("http://localhost:5000", { auth: { token } });

socket.on("connect_error", (e) => console.log("connect_error:", e.message));
socket.on("connect", () => {
  console.log("connected");
  socket.emit("workspace:join", wsId, (res) => console.log("join:", res));
});
socket.onAny((event, payload) => console.log(`${event}`, JSON.stringify(payload)));