import { useCallback, useEffect, useRef, useState } from "react";
import { emptyData, readSnapshot, STORAGE_KEY } from "./data";
import type { HavenData } from "./data";

type Update = (data: HavenData) => HavenData;

export function hasSavedSession(id: string): boolean {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return !!saved && readSnapshot(JSON.parse(saved)).sessions.some((session) => session.id === id);
  } catch {
    return false;
  }
}

export function useHavenData() {
  const [initial] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return { data: saved ? readSnapshot(JSON.parse(saved)) : emptyData(), problem: "" };
    } catch {
      return { data: emptyData(), problem: "Saved study data could not be read. New changes will stay in this tab." };
    }
  });
  const [data, setData] = useState(initial.data);
  const [storageMessage, setStorageMessage] = useState(initial.problem);
  const current = useRef(data);
  const pending = useRef<Update[]>([]);
  const canPersist = useRef(!initial.problem);

  const refreshView = useCallback(() => {
    setData(pending.current.reduce((snapshot, apply) => apply(snapshot), current.current));
  }, []);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (!canPersist.current) return;
      if (event.key !== STORAGE_KEY && event.key !== null) return;
      try {
        const latest = localStorage.getItem(STORAGE_KEY);
        current.current = latest ? readSnapshot(JSON.parse(latest)) : emptyData();
        refreshView();
      } catch {
        canPersist.current = false;
        setStorageMessage("Saved study data changed and could not be read. New changes will stay in this tab.");
      }
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [refreshView]);

  const update = useCallback((updater: Update) => {
    pending.current.push(updater);
    refreshView();
    const apply = () => {
      if (canPersist.current) {
        try {
          const latest = localStorage.getItem(STORAGE_KEY);
          current.current = latest ? readSnapshot(JSON.parse(latest)) : emptyData();
        } catch {
          canPersist.current = false;
          setStorageMessage("Saved study data could not be read. New changes will stay in this tab.");
        }
      }
      const next = updater(current.current);
      if (canPersist.current && next !== current.current) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
          setStorageMessage("");
        } catch {
          canPersist.current = false;
          setStorageMessage("Haven could not save changes on this device. Export your data before closing this tab.");
        }
      }
      current.current = next;
      pending.current = pending.current.filter((item) => item !== updater);
      refreshView();
      return next;
    };
    return navigator.locks ? navigator.locks.request(STORAGE_KEY, apply) : Promise.resolve(apply());
  }, [refreshView]);

  return { data, update, storageMessage };
}
