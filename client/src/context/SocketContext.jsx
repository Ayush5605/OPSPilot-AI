import { createContext, useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import { SOCKET_URL } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import { useWorkspace } from "../hooks/useWorkspace";

export const SocketContext = createContext({ socket: null, connected: false, version: 0 });

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const { currentId } = useWorkspace();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [version, setVersion] = useState(0); // bumps each time a workspace room is (re)joined
  const currentRef = useRef(currentId);
  currentRef.current = currentId;

  // One authenticated connection per signed-in user (the HttpOnly cookie carries the JWT)
  useEffect(() => {
    if (!user) return undefined;
    const s = io(SOCKET_URL, { withCredentials: true });

    const join = () => {
      if (!currentRef.current) return;
      s.emit("workspace:join", currentRef.current, (res) => {
        if (res?.ok) {
          setConnected(true);
          setVersion((v) => v + 1);
        }
      });
    };
    s.on("connect", join);
    s.on("disconnect", () => setConnected(false));
    s.on("connect_error", () => setConnected(false));

    setSocket(s);
    return () => {
      s.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [user?._id]);

  // Switch rooms when the workspace changes (membership is verified server-side)
  useEffect(() => {
    if (!socket || !currentId) return undefined;
    if (socket.connected) {
      socket.emit("workspace:join", currentId, (res) => {
        if (res?.ok) {
          setConnected(true);
          setVersion((v) => v + 1);
        }
      });
    }
    return () => {
      socket.emit("workspace:leave", currentId);
    };
  }, [socket, currentId]);

  const value = useMemo(() => ({ socket, connected, version }), [socket, connected, version]);
  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}
