import { useCallback, useContext, useEffect, useRef } from "react";
import { SocketContext } from "../context/SocketContext";

export const useSocket = () => useContext(SocketContext);

// Subscribe to one or more socket events; handler gets (payload, eventName)
export function useLiveEvents(events, handler) {
  const { socket } = useSocket();
  const ref = useRef(handler);
  ref.current = handler;
  const key = events.join("|");

  useEffect(() => {
    if (!socket) return undefined;
    const bound = key.split("|").map((ev) => {
      const fn = (payload) => ref.current(payload, ev);
      socket.on(ev, fn);
      return [ev, fn];
    });
    return () => bound.forEach(([ev, fn]) => socket.off(ev, fn));
  }, [socket, key]);
}

// Silent, debounced refetch when matching events arrive, and again after a reconnect.
// MongoDB is the source of truth, so a missed event is fixed by refetching.
export function useLiveReload(reload, events, filter) {
  const { version } = useSocket();
  const reloadRef = useRef(reload);
  reloadRef.current = reload;
  const timer = useRef(null);

  const trigger = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => reloadRef.current(true), 400);
  }, []);

  useLiveEvents(events, (payload) => {
    if (!filter || filter(payload)) trigger();
  });

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    trigger();
  }, [version, trigger]);

  useEffect(() => () => clearTimeout(timer.current), []);
}
