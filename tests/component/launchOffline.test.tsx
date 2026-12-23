import { beforeEach, expect, it, jest } from "@jest/globals";
import { act, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { DEMO_ME, seedDemo } from "@/demo/data";
import { AuthProvider, useAuth } from "@/features/auth/AuthProvider";
import { profileService } from "@/features/profiles/profileService";
import { cache } from "@/services/cache";

/** D-88: a signed-in owner with no signal opens the app from the profile kept on the phone. */
const mockSession = { user: { id: "d0000000-0000-4000-8000-000000000001", email_confirmed_at: "2026-01-01" } };
jest.mock("@/services/supabase/client", () => {
  const client = {
    auth: {
      getSession: async () => ({ data: { session: mockSession } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  };
  return { getSupabase: () => client };
});
jest.mock("expo-linking", () => ({ parse: () => ({ path: "" }) }));
jest.mock("@/services/purchases/store", () => ({ store: { start: async () => {}, stop: async () => {} } }), {
  virtual: true,
});

const me = seedDemo().users.find((u) => u.id === DEMO_ME)!;
const Gate = () => <Text>{`gate:${useAuth().gate}`}</Text>;
const down = { ok: false, error: { key: "offline" } } as never;
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 1700))));

beforeEach(() => void jest.restoreAllMocks());

it("opens from the kept profile when the profile can't load", async () => {
  jest.spyOn(profileService, "getMine").mockResolvedValue(down);
  jest.spyOn(cache, "get").mockResolvedValue({ data: me, savedAt: Date.now() } as never);
  await render(
    <AuthProvider>
      <Gate />
    </AuthProvider>,
  );
  await settle();
  expect(screen.getByText("gate:app")).toBeTruthy();
});

it("with nothing kept, it waits instead of sending the owner back to sign-up", async () => {
  jest.spyOn(profileService, "getMine").mockResolvedValue(down);
  jest.spyOn(cache, "get").mockResolvedValue(null);
  await render(
    <AuthProvider>
      <Gate />
    </AuthProvider>,
  );
  await settle();
  expect(screen.getByText("gate:loading")).toBeTruthy();
});

it("never keeps an unfinished account", async () => {
  const set = jest.spyOn(cache, "set").mockResolvedValue(undefined);
  jest
    .spyOn(profileService, "getMine")
    .mockResolvedValue({ ok: true, data: { ...me, onboarding_completed_at: null, onboarding_skipped_at: null } });
  await render(
    <AuthProvider>
      <Gate />
    </AuthProvider>,
  );
  await settle();
  expect(set).not.toHaveBeenCalled();
  expect(screen.getByText("gate:onboarding")).toBeTruthy();
});
