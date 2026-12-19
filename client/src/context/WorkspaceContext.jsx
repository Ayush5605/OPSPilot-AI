import { createContext, useCallback, useEffect, useMemo, useState } from "react";
import { workspaceApi } from "../services/workspace.api";
import { useAuth } from "../hooks/useAuth";

export const WorkspaceContext = createContext(null);
const KEY = "opspilot.workspaceId";

const readStored = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

export function WorkspaceProvider({ children }) {
  const { user } = useAuth();
  const [workspaces, setWorkspaces] = useState([]);
  const [currentId, setCurrentId] = useState(readStored);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async (preferId) => {
    const { workspaces: list } = await workspaceApi.list();
    setWorkspaces(list);
    setCurrentId((prev) => {
      if (preferId && list.some((w) => w._id === preferId)) return preferId;
      if (list.some((w) => w._id === prev)) return prev;
      return list[0]?._id ?? null;
    });
    return list;
  }, []);

  useEffect(() => {
    if (!user) {
      setWorkspaces([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    refresh()
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user?._id, refresh]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    try {
      if (currentId) localStorage.setItem(KEY, currentId);
      else localStorage.removeItem(KEY);
    } catch {
      /* storage unavailable, selection just won't persist */
    }
  }, [currentId]);

  const create = useCallback(
    async (body) => {
      const { workspace } = await workspaceApi.create(body);
      await refresh(workspace._id);
      return workspace;
    },
    [refresh]
  );

  const value = useMemo(() => {
    const current = workspaces.find((w) => w._id === currentId) || null;
    return {
      workspaces,
      current,
      currentId: current?._id ?? null,
      role: current?.role ?? null,
      loading,
      select: setCurrentId,
      refresh,
      create,
    };
  }, [workspaces, currentId, loading, refresh, create]);

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}
