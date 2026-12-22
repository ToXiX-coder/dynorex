import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Which mods came from a quick log (D-82) and still want their details. Kept on this phone: it only drives the
 * "Finish" reminder. The mod itself is saved like any other, as In Progress, so nothing is lost without this list.
 */
const KEY = (userId: string) => `dynorex:quick-logs:v1:${userId}`;
const MAX = 50;

async function read(userId: string): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY(userId));
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}
const write = (userId: string, ids: string[]) =>
  AsyncStorage.setItem(KEY(userId), JSON.stringify(ids.slice(-MAX))).catch(() => {});

export const quickLogs = {
  list: read,
  add: async (userId: string, modId: string) =>
    write(userId, [...(await read(userId)).filter((x) => x !== modId), modId]),
  remove: async (userId: string, modId: string) =>
    write(
      userId,
      (await read(userId)).filter((x) => x !== modId),
    ),
};

/** Quick logs still waiting: marked here, and not yet finished (or gone) in the mod list. */
export const unfinished = <T extends { id: string; status: string }>(ids: readonly string[], mods: readonly T[]) =>
  mods.filter((m) => m.status === "in_progress" && ids.includes(m.id));
