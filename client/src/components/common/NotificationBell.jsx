import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import { notificationApi } from "../../services/notification.api";
import { useWorkspace } from "../../hooks/useWorkspace";
import { useFetch } from "../../hooks/useFetch";
import { useLiveEvents } from "../../hooks/useSocket";
import { useToast } from "../../hooks/useToast";
import { timeAgo } from "../../utils/format";

export default function NotificationBell() {
  const { currentId } = useWorkspace();
  const toast = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  const { data, reload } = useFetch(
    () => notificationApi.list(currentId, { limit: 12 }),
    [currentId],
    { enabled: Boolean(currentId) }
  );

  useLiveEvents(["notification:new"], (n) => {
    reload(true);
    toast.info(n.title, n.message);
  });

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const unread = data?.unreadCount ?? 0;
  const items = data?.notifications ?? [];

  const openItem = async (n) => {
    setOpen(false);
    if (!n.isRead) notificationApi.read(currentId, n._id).then(() => reload(true)).catch(() => {});
    if (n.incidentId) navigate(`/incidents/${n.incidentId}`);
  };

  const markAll = async () => {
    try {
      await notificationApi.readAll(currentId);
      reload(true);
    } catch (e) {
      toast.error("Could not mark as read", e.message);
    }
  };

  return (
    <div className="relative" ref={box}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        aria-expanded={open}
        className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[22rem] max-w-[calc(100vw-1.5rem)] rounded-xl border border-line bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-sm font-semibold">Notifications</p>
            <button onClick={markAll} disabled={!unread} className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline disabled:text-slate-400 disabled:no-underline">
              <CheckCheck className="h-3.5 w-3.5" /> Mark all as read
            </button>
          </div>
          <div className="scroll-thin max-h-96 overflow-y-auto">
            {items.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-slate-500">You're all caught up.</p>
            ) : (
              items.map((n) => (
                <button key={n._id} onClick={() => openItem(n)} className="flex w-full gap-3 border-b border-line px-4 py-3 text-left last:border-0 hover:bg-slate-50">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.isRead ? "bg-transparent" : "bg-indigo-600"}`} />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-sm ${n.isRead ? "text-slate-600" : "font-medium text-ink"}`}>{n.title}</span>
                    {n.message && <span className="block truncate text-xs text-slate-500">{n.message}</span>}
                    <span className="mt-0.5 block text-xs text-slate-400">{timeAgo(n.createdAt)}</span>
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
