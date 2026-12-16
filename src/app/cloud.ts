import { createClient } from "@supabase/supabase-js";
import { readSnapshot } from "./data";
import type { HavenData } from "./data";

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

export const cloud = url && key ? createClient(url, key, { auth: { flowType: "pkce" } }) : null;

export interface CloudSnapshot {
  revision: number;
  snapshot: HavenData | null;
}

export async function readCloud(): Promise<CloudSnapshot> {
  if (!cloud) throw new Error("Cloud storage is unavailable.");
  const { data, error } = await cloud.rpc("haven_read");
  if (error) throw error;
  if (!data || !Number.isSafeInteger(data.revision) || data.revision < 0) throw new Error("The cloud returned an invalid revision.");
  return { revision: data.revision, snapshot: data.snapshot === null ? null : readSnapshot(data.snapshot) };
}

export async function writeCloud(revision: number, snapshot: HavenData | null) {
  if (!cloud) throw new Error("Cloud storage is unavailable.");
  const { data, error } = await cloud.rpc("haven_write", { expected_revision: revision, input_snapshot: snapshot });
  if (error?.code === "40001") throw new Error("Cloud data changed on another device. Refresh the cloud status before trying again.");
  if (error) throw error;
  if (!Number.isSafeInteger(data)) throw new Error("The cloud did not return a saved revision.");
  return data as number;
}
