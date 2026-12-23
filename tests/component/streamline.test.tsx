import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { StyleSheet } from "react-native";
import EditProfile from "@/app/(tabs)/(home)/profile-edit";
import DynoLog from "@/app/(tabs)/garage/[vehicleId]/dyno";
import TrackLaps from "@/app/(tabs)/garage/[vehicleId]/laps";
import Maintenance from "@/app/(tabs)/garage/[vehicleId]/maintenance";
import AddVehicle from "@/app/(tabs)/garage/new";
import YourBusiness from "@/app/(tabs)/paddock/business";
import NewEvent from "@/app/(tabs)/paddock/new";
import Sell from "@/app/(tabs)/paddock/sell";
import RoomChat from "@/app/chat/[type]/[roomId]";
import ClubScreen from "@/app/clubs/[clubId]";
import EventScreen from "@/app/events/[eventId]";
import OfferChat from "@/app/offers/[offerId]";
import StepVehicle from "@/app/onboarding";
import RequestScreen from "@/app/requests/[requestId]";
import { EventPoster } from "@/components/paddock/EventPoster";
import { DEMO_ME, seedDemo } from "@/demo/data";
import { suggestNextDue } from "@/domain/maintenance";
import { recordDate } from "@/domain/record";
import { localToday } from "@/domain/when";
import { AuthContext, type AuthState } from "@/features/auth/AuthProvider";
import { maintenanceService } from "@/features/garage/maintenanceService";
import { proofService } from "@/features/garage/proofService";
import { Receipts } from "@/features/garage/Receipts";
import { recordsService } from "@/features/garage/recordsService";
import { chatService } from "@/features/paddock/chatService";
import { communityService } from "@/features/paddock/communityService";
import { eventService } from "@/features/paddock/eventService";
import { servicesService } from "@/features/paddock/servicesService";
import { shopService } from "@/features/paddock/shopService";
import { profileService } from "@/features/profiles/profileService";
import { applyTheme } from "@/theme/themes";

/** D-88: every main form asks for the least it can. These run the real screens on the sample data. */
let mockParams: Record<string, string> = {};
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true) };
jest.mock("expo-router", () => ({
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (cb: () => void) => {
    const { useEffect: ue } = jest.requireActual<typeof import("react")>("react");
    ue(() => cb(), [cb]);
  },
  // render the header's right-hand button (the "⋯" menu) so it can be tested and audited
  Stack: { Screen: ({ options }: { options?: { headerRight?: () => unknown } }) => options?.headerRight?.() ?? null },
  Redirect: () => null,
  Link: ({ children }: { children: unknown }) => children,
}));
jest.mock("react-native-safe-area-context", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    SafeAreaView: View,
    SafeAreaProvider: View,
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});
jest.mock("@/services/analytics", () => ({ analytics: { track: jest.fn() } }));
jest.mock("expo-crypto", () => ({ randomUUID: () => "00000000-0000-4000-8000-000000000999" }));
const mockPick = jest.fn<() => Promise<unknown>>();
const mockUpload = jest.fn<() => Promise<unknown>>();
jest.mock("@/services/media/photos", () => ({
  pickPhoto: () => mockPick(),
  uploadPhoto: () => ({ promise: mockUpload(), cancel: async () => {} }),
  signedPhotoUrl: async () => null,
  registerPhoto: async () => ({ ok: true, data: {} }),
}));
jest.mock("expo-image-picker", () => ({}));
jest.mock("expo-image-manipulator", () => ({ ImageManipulator: {}, SaveFormat: { JPEG: "jpeg" } }));
jest.mock("expo-file-system/legacy", () => ({}));
jest.mock("@/services/config", () => {
  const flags = { ...jest.requireActual<typeof import("@/domain/flags")>("@/domain/flags").DEFAULT_FLAGS };
  return {
    config: {
      appEnv: "development",
      supabaseUrl: null,
      supabaseAnonKey: null,
      sentryDsn: null,
      mapboxToken: null,
      release: "test",
      flags: {
        ...flags,
        subscriptions: true,
        discoverNearby: true,
        buildOfTheWeek: true,
        line: true,
        paddock: true,
        marketplace: true,
        torqChat: true,
      },
      appStoreUrl: null,
      playStoreUrl: null,
      easProjectId: null,
      demoMode: true,
      revenueCatIosKey: null,
      revenueCatAndroidKey: null,
      legal: { terms: null, privacy: null, guidelines: null, affiliate: null, supportEmail: null },
    },
    backendConfigured: () => true,
    resolveDemoMode: () => true,
  };
});

const me = seedDemo().users.find((u) => u.id === DEMO_ME)!;
const auth = {
  status: "signedIn",
  gate: "app",
  user: { id: DEMO_ME, email: null, emailVerified: true, providers: ["pitch"] },
  profile: me,
  guest: false,
  enterGuest: () => {},
  exitGuest: () => {},
  refreshProfile: async () => {},
  refreshSession: async () => {},
} as unknown as AuthState;

const WRX = "d0000000-0000-4000-8000-000000000101";
const PRIVATE_CLUB = "Weekend Warrior Crew";
const wait = (ms = 500) => act(async () => void (await new Promise((r) => setTimeout(r, ms))));
const show = async (ui: ReactElement, params: Record<string, string> = {}, profile: unknown = me) => {
  mockParams = params;
  await render(<AuthContext.Provider value={{ ...auth, profile } as unknown as AuthState}>{ui}</AuthContext.Provider>);
  await wait();
};
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
const tick = (name: string) => fireEvent.press(screen.getByRole("checkbox", { name }));
const type = (label: string, v: string) => fireEvent.changeText(screen.getByLabelText(label), v);
const expanded = (name: string) => screen.getByRole("button", { name }).props.accessibilityState?.expanded;

beforeEach(() => {
  jest.restoreAllMocks();
  mockRouter.replace.mockClear();
  mockRouter.back.mockClear();
  mockUpload.mockReset();
});

describe("sign-up: the first vehicle", () => {
  const fresh = { ...me, onboarding_step: 0, onboarding_completed_at: null };

  it("is step 1 of 2, saves the right type of vehicle, and goes straight to the goal", async () => {
    const add = jest.spyOn(profileService, "addFirstVehicle").mockResolvedValue({ ok: true, data: undefined });
    const step = jest.spyOn(profileService, "setOnboardingStep").mockResolvedValue({ ok: true, data: undefined });
    await show(<StepVehicle />, {}, fresh);
    expect(screen.getByLabelText("Step 1 of 2")).toBeTruthy();
    await press("Save and continue");
    expect(screen.getByText("Choose the make")).toBeTruthy();
    expect(add).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole("radio", { name: "E-moto" }));
    await press(/^Year:/);
    await press("Done");
    await press(/^Brand:/);
    await press("Sur-Ron");
    await wait(400); // the model list opens by itself
    await fireEvent.changeText(screen.getByLabelText("Search model"), "Light Bee X");
    await fireEvent.press(screen.getAllByRole("button", { name: /Light Bee X/ })[0]!);
    await press("Save and continue");
    expect(add).toHaveBeenCalledWith(expect.objectContaining({ kind: "ebike", make: "Sur-Ron" }));
    expect(step).toHaveBeenCalledWith(2);
    expect(mockRouter.replace).toHaveBeenCalledWith("/onboarding/goal");
  });
});

describe("add a vehicle", () => {
  it("keeps the optional parts folded, and opens the one that needs fixing", async () => {
    await show(<AddVehicle />);
    expect(screen.queryByLabelText("Odometer")).toBeNull();
    expect(screen.queryByLabelText("Power (hp)")).toBeNull();
    await press("Odometer and notes");
    await type("Odometer", "abc");
    await press("Odometer and notes");
    expect(expanded("Odometer and notes")).toBe(false);
    await press("Save vehicle");
    expect(expanded("Odometer and notes")).toBe(true);
    expect(expanded("Stock numbers")).toBe(false);
  });
});

describe("log maintenance", () => {
  it("takes two taps for a common job, with the next one worked out", async () => {
    const add = jest.spyOn(maintenanceService, "add");
    await show(<Maintenance />, { vehicleId: WRX, new: "1" });
    const car = seedDemo().vehicles.find((v) => v.id === WRX)!;
    await tick("Oil change");
    const due = suggestNextDue("Oil change", localToday(), Number(car.odometer));
    expect(screen.getByText(new RegExp(recordDate(due.next_due_on!)))).toBeTruthy();
    await press("Log it");
    await wait();
    expect(add).toHaveBeenCalledWith(
      WRX,
      expect.objectContaining({ title: "Oil change", done_on: localToday(), ...due }),
    );
    // says so, and takes the receipt right there
    expect(screen.getByText("Oil change logged")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Snap receipt" })).toBeTruthy();
  });

  it("leaves your own next due date alone, and never invents one for an unknown job", async () => {
    const add = jest.spyOn(maintenanceService, "add");
    await show(<Maintenance />, { vehicleId: WRX, new: "1" });
    await type("What was done, required", "Fixed the squeak");
    await press("Next due");
    await type("Next due at (miles)", "70000");
    await type("What was done, required", "Oil change");
    await press("Log it");
    await wait();
    expect(add.mock.calls[0]![1].next_due_odometer).toBe(70000);
  });
});

describe("dyno and laps", () => {
  it("copies the dyno from the last visit, folded but named", async () => {
    await show(<DynoLog />, { vehicleId: WRX });
    await press("Log a dyno result");
    expect(expanded("Dyno and shop")).toBe(false);
    expect(screen.getByLabelText("Peak whp, required")).toBeTruthy();
  });

  it("shows the dyno choices when there is no last visit to copy", async () => {
    jest.spyOn(proofService, "dynoResults").mockResolvedValue({ ok: true, data: [] });
    await show(<DynoLog />, { vehicleId: WRX });
    await press("Log a dyno result");
    expect(expanded("Dyno and shop")).toBe(true);
  });

  it("asks before deleting a lap", async () => {
    const lap = { id: "l1", track: "Sample Raceway", lap_ms: 102310, driven_on: "2026-12-01", source: "stopwatch" };
    jest.spyOn(proofService, "laps").mockResolvedValue({ ok: true, data: [lap] as never });
    const remove = jest.spyOn(proofService, "removeLap").mockResolvedValue({ ok: true, data: undefined });
    await show(<TrackLaps />, { vehicleId: WRX });
    await tick("Delete");
    expect(remove).not.toHaveBeenCalled();
    expect(screen.getByText("Delete this lap?")).toBeTruthy();
    await fireEvent.press(screen.getAllByRole("button", { name: "Delete" }).at(-1)!);
    expect(remove).toHaveBeenCalledWith("l1");
  });
});

describe("sell a part", () => {
  it("can't list the same part twice when only its photo failed", async () => {
    const create = jest.spyOn(shopService, "create").mockResolvedValue({ ok: true, data: "listing-1" });
    mockPick.mockResolvedValue({ ok: true, data: { uri: "file:///p.jpg", width: 10, height: 10 } });
    mockUpload.mockResolvedValue({ ok: false, error: { key: "offline" } });
    await show(<Sell />);
    await type("What are you selling, required", "Cat-back exhaust");
    await type("Price in dollars, required", "450");
    await type("City or area, required", "Sample City");
    await tick("Used");
    await press("Choose photo");
    await press("List it");
    await wait(100);
    expect(create).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Listing saved")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "List it" })).toBeNull();
  });
});

describe("your business", () => {
  it("opens on the work, with the page itself folded", async () => {
    await show(<YourBusiness />);
    if (screen.queryByRole("button", { name: "Create business page" })) {
      await type("Business name, required", "Sample Speed Shop Two");
      await type("City or area, required", "Sample City");
      await press("Create business page");
      await wait();
      expect(screen.getByText("Your page is up. Add your services next.")).toBeTruthy();
    }
    expect(expanded("Page details")).toBe(false);
    expect(screen.getByRole("button", { name: "Add a service" })).toBeTruthy();
  });
});

describe("events", () => {
  it("hosts with a club picked on the form, and warns when that club is private", async () => {
    const create = jest.spyOn(eventService, "create").mockResolvedValue({ ok: true, data: "event-1" });
    await show(<NewEvent />);
    expect(screen.queryByText("Anyone can see this meet")).toBeNull();
    const chip = screen.getByText(PRIVATE_CLUB);
    await fireEvent.press(chip);
    await wait();
    expect(screen.getByText("Anyone can see this meet")).toBeTruthy();
    await fireEvent.press(screen.getByText("Just me"));
    await wait(50);
    expect(screen.queryByText("Anyone can see this meet")).toBeNull();
    await fireEvent.press(screen.getByText(PRIVATE_CLUB));
    await wait();
    await type("Event name, required", "Crew night");
    await fireEvent.changeText(screen.getByLabelText(/^Meeting place/), "Sample Hills");
    await press("Create event");
    await wait(50);
    expect(create.mock.calls[0]![0].club_id).toBeTruthy();
  });

  it("checks you in on the sixth digit", async () => {
    const S = seedDemo().events.find((e) => e.id.endsWith("701"))!;
    const soon = (m: number) => new Date(Date.now() + m * 60_000).toISOString();
    const real = await eventService.publicEvent(S.id);
    if (!real.ok || !real.data) throw new Error("sample event missing");
    const live = { ...real.data, starts_at: soon(10), ends_at: soon(120) };
    jest.spyOn(eventService, "publicEvent").mockResolvedValue({ ok: true, data: live });
    jest.spyOn(eventService, "myRsvp").mockResolvedValue({ ok: true, data: "going" } as never);
    const checkIn = jest.spyOn(eventService, "checkIn").mockResolvedValue({ ok: true, data: undefined } as never);
    await show(<EventScreen />, { eventId: S.id });
    await type("Check-in code", "12345");
    expect(checkIn).not.toHaveBeenCalled();
    await type("Check-in code", "123456");
    expect(checkIn).toHaveBeenCalledWith(S.id, "123456");
    expect(checkIn).toHaveBeenCalledTimes(1);
  });
});

describe("edit profile", () => {
  it("saving takes you back", async () => {
    await show(<EditProfile />);
    await press("Save");
    await wait();
    expect(mockRouter.back).toHaveBeenCalled();
  });
});

describe("chats on a bad connection", () => {
  const offline = { ok: false, error: { key: "offline" } } as never;
  const refreshNow = () => act(async () => void (await jest.advanceTimersByTimeAsync(16_000)));
  const msg = {
    message_id: "m1",
    mine: false,
    sender_username: "apex",
    body: "See you at 7",
    created_at: "2026-12-22",
  };
  const request = {
    request_id: "d0000000-0000-4000-8000-000000000e31",
    role: "customer",
    business_id: "b1",
    business_name: "Sample Speed Shop",
    service_name: "Oil change",
    customer_username: "me",
    vehicle_text: null as string | null,
    preferred_date: null,
    message: "Can you fit me in?",
    status: "accepted",
    created_at: "2026-12-22",
  };
  const live = async (ui: ReactElement, params: Record<string, string>) => {
    jest.useFakeTimers();
    mockParams = params;
    await render(<AuthContext.Provider value={auth}>{ui}</AuthContext.Provider>);
    await act(async () => void (await jest.advanceTimersByTimeAsync(100)));
  };
  const cases: [string, () => ReactElement, Record<string, string>, () => void, () => void][] = [
    [
      "a shop request",
      () => <RequestScreen />,
      { requestId: request.request_id },
      () => {
        jest.spyOn(servicesService, "requestDetail").mockResolvedValue({ ok: true, data: request } as never);
        jest.spyOn(servicesService, "thread").mockResolvedValue({ ok: true, data: [msg] });
      },
      () => {
        jest.spyOn(servicesService, "requestDetail").mockResolvedValue(offline);
        jest.spyOn(servicesService, "thread").mockResolvedValue(offline);
      },
    ],
    [
      "an offer",
      () => <OfferChat />,
      { offerId: request.request_id },
      () => {
        const o = {
          offer_id: request.request_id,
          listing_title: "Wheels",
          seller_username: "apex",
          amount_minor: 100,
          currency: "USD",
          status: "open",
        };
        jest.spyOn(shopService, "myOffers").mockResolvedValue({ ok: true, data: [o] } as never);
        jest.spyOn(shopService, "thread").mockResolvedValue({ ok: true, data: [msg] });
      },
      () => {
        jest.spyOn(shopService, "myOffers").mockResolvedValue(offline);
        jest.spyOn(shopService, "thread").mockResolvedValue(offline);
      },
    ],
    [
      "a group chat",
      () => <RoomChat />,
      { type: "event", roomId: request.request_id },
      () => void jest.spyOn(chatService, "messages").mockResolvedValue({ ok: true, data: [msg] } as never),
      () => void jest.spyOn(chatService, "messages").mockResolvedValue(offline),
    ],
  ];
  afterEach(() => {
    jest.useRealTimers();
  });

  it.each(cases)("%s keeps its messages and your draft when a refresh fails", async (_n, ui, params, up, down) => {
    up();
    await live(ui(), params);
    await fireEvent.changeText(screen.getByPlaceholderText("Message…"), "On my way");
    down();
    await refreshNow();
    expect(screen.getByText("See you at 7")).toBeTruthy();
    expect(screen.getByPlaceholderText("Message…").props.value).toBe("On my way");
  });

  it.each(cases)("%s that can't load says so and tries again", async (_n, ui, params, up, down) => {
    down();
    await live(ui(), params);
    expect(screen.queryByText("See you at 7")).toBeNull();
    expect(screen.queryByPlaceholderText("Message…")).toBeNull();
    up();
    await fireEvent.press(screen.getAllByRole("button")[0]!);
    await act(async () => void (await jest.advanceTimersByTimeAsync(100)));
    expect(screen.getByText("See you at 7")).toBeTruthy();
  });

  it("a finished job goes into the right log, filled in", async () => {
    const car = seedDemo().vehicles.find((v) => v.id === WRX)!;
    const done = { ...request, status: "completed", vehicle_text: `${car.year} ${car.make} ${car.model}` };
    jest.spyOn(servicesService, "requestDetail").mockResolvedValue({ ok: true, data: done } as never);
    jest.spyOn(servicesService, "thread").mockResolvedValue({ ok: true, data: [] });
    await live(<RequestScreen />, { requestId: request.request_id });
    await act(async () => void (await jest.advanceTimersByTimeAsync(500)));
    await fireEvent.press(screen.getByRole("button", { name: /^Log it on your/ }));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/garage/[vehicleId]/maintenance",
      params: { vehicleId: WRX, new: "1", job: "Oil change", by: "Sample Speed Shop" },
    });
  });
});

it("maintenance opened from a finished job is filled in", async () => {
  await show(<Maintenance />, { vehicleId: WRX, new: "1", job: "Oil change", by: "Sample Speed Shop" });
  expect(screen.getByLabelText("What was done, required").props.value).toBe("Oil change");
  await press("Notes");
  expect(screen.getByDisplayValue("Done by Sample Speed Shop")).toBeTruthy();
});

it("the event poster's text stays light on its black card in the light theme", async () => {
  applyTheme("daylight", "lime");
  try {
    await render(<EventPoster startsAt="2026-12-27T08:00:00" kind="meet" />);
    const day = StyleSheet.flatten(screen.getByText("27", { includeHiddenElements: true }).props.style);
    expect(day.color).toBe("#F2EFE8");
  } finally {
    applyTheme("asphalt", "lime");
  }
});

describe("pages on a bad connection", () => {
  const down = { ok: false, error: { key: "offline" } } as never;
  const CLUB = "d0000000-0000-4000-8000-000000000801";
  const EVENT = "d0000000-0000-4000-8000-000000000701";

  it("says offline, not 'Not found', and Retry opens the club", async () => {
    const spy = jest.spyOn(communityService, "club").mockResolvedValue(down);
    await show(<ClubScreen />, { clubId: CLUB });
    expect(screen.getByText("You're offline")).toBeTruthy();
    expect(screen.queryByText("Not found")).toBeNull();
    spy.mockRestore();
    await press("Retry");
    await wait();
    expect(screen.getByRole("button", { name: "Club chat" })).toBeTruthy();
  });

  it("never offers a member 'Join club' because their status didn't load", async () => {
    jest.spyOn(communityService, "clubStatus").mockResolvedValue(down);
    await show(<ClubScreen />, { clubId: CLUB });
    expect(screen.queryByRole("button", { name: "Join club" })).toBeNull();
    expect(screen.getByText("You're offline")).toBeTruthy();
  });

  it("still says Not found for a page that isn't there", async () => {
    await show(<ClubScreen />, { clubId: "d0000000-0000-4000-8000-00000000ffff" });
    expect(screen.getByText("Not found")).toBeTruthy();
  });

  it("an event that didn't load can be retried", async () => {
    const spy = jest.spyOn(eventService, "publicEvent").mockResolvedValue(down);
    await show(<EventScreen />, { eventId: EVENT });
    expect(screen.getByText("You're offline")).toBeTruthy();
    spy.mockRestore();
    await press("Retry");
    await wait();
    expect(screen.queryByText("You're offline")).toBeNull();
    expect(screen.queryByText("Not found")).toBeNull();
  });

  it("never shows the 'create a page' form to a shop whose page didn't load", async () => {
    jest.spyOn(servicesService, "myBusiness").mockResolvedValue(down);
    await show(<YourBusiness />);
    expect(screen.getByText("You're offline")).toBeTruthy();
    expect(screen.queryByLabelText("Business name")).toBeNull();
  });
});

it("asks before removing a receipt", async () => {
  jest.spyOn(recordsService, "receipts").mockResolvedValue({
    ok: true,
    data: [{ id: "r1", mod_id: "m1", maintenance_id: null, storage_path: "x" }],
  } as never);
  const remove = jest.spyOn(recordsService, "removeReceipt").mockResolvedValue({ ok: true, data: undefined } as never);
  await show(<Receipts vehicleId={WRX} item={{ modId: "m1" } as never} />);
  await press("Remove receipt 1");
  expect(remove).not.toHaveBeenCalled();
});

it("asks before taking down a member's club post", async () => {
  const CLUB = "d0000000-0000-4000-8000-000000000804";
  const post = seedDemo().posts[0]!;
  jest.spyOn(communityService, "clubPosts").mockResolvedValue({
    ok: true,
    data: [{ ...post, post_id: post.id, author_username: "someone_else", body: "Selling my seats", likes_count: 0 }],
  } as never);
  const down = jest.spyOn(communityService, "removeClubPost").mockResolvedValue({ ok: true, data: undefined } as never);
  await show(<ClubScreen />, { clubId: CLUB });
  await press("Take down this post by @someone_else");
  expect(down).not.toHaveBeenCalled();
  await press("Take Down");
  await wait();
  expect(down).toHaveBeenCalledWith(post.id);
});
