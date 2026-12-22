import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import NewEvent from "@/app/(tabs)/paddock/new";
import { AuthContext, type AuthState } from "@/features/auth/AuthProvider";

const CLUB = "d0000000-0000-4000-8000-000000000801";
const EVENT = "d0000000-0000-4000-8000-000000000701";
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => mockParams,
  Stack: { Screen: () => null },
}));
jest.mock("react-native-safe-area-context", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock("expo-crypto", () => ({ randomUUID: () => "ref-1" }));
jest.mock("@/providers/AppProviders", () => ({ useFlags: () => ({ paddock: true }) }));

type Any = (...a: unknown[]) => Promise<unknown>;
const mockClub = jest.fn<Any>();
const mockCreate = jest.fn<Any>();
const mockOrganizer = jest.fn<Any>();
jest.mock("@/features/paddock/communityService", () => ({
  communityService: { club: (...a: unknown[]) => mockClub(...a) },
}));
jest.mock("@/features/paddock/eventService", () => ({
  eventService: {
    create: (...a: unknown[]) => mockCreate(...a),
    asOrganizer: (...a: unknown[]) => mockOrganizer(...a),
  },
}));

const auth = { status: "signedIn", user: { id: "u1" } } as unknown as AuthState;
const show = async () => {
  await render(
    <AuthContext.Provider value={auth}>
      <NewEvent />
    </AuthContext.Provider>,
  );
  await act(async () => {});
};
const club = (visibility: string) =>
  mockClub.mockResolvedValue({ ok: true, data: { name: "Canyon Crew", visibility } });

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { clubId: CLUB };
  mockCreate.mockResolvedValue({ ok: true, data: EVENT });
});

describe("hosting a meet (D-87)", () => {
  it("warns that a private club's meet is public", async () => {
    club("private");
    await show();
    expect(await screen.findByText("Anyone can see this meet")).toBeTruthy();
    expect(screen.getByText(/Canyon Crew is private, but its meets are public/)).toBeTruthy();
  });

  it("doesn't warn for a public club", async () => {
    club("public");
    await show();
    expect(await screen.findByText("Hosted in Canyon Crew")).toBeTruthy();
    expect(screen.queryByText("Anyone can see this meet")).toBeNull();
  });

  it("warns when the club can't be loaded, since it may be private", async () => {
    mockClub.mockResolvedValue({ ok: false, error: { key: "offline" } });
    await show();
    expect(await screen.findByText("Anyone can see this meet")).toBeTruthy();
  });

  it("warns when editing a private club's meet too", async () => {
    club("private");
    mockParams = { edit: EVENT };
    const at = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
    mockOrganizer.mockResolvedValue({
      ok: true,
      data: {
        id: EVENT,
        title: "Night meet",
        description: null,
        location_text: "Lot 4",
        place_lat: null,
        place_lng: null,
        capacity: 20,
        club_id: CLUB,
        starts_at: at(24),
        ends_at: at(26),
      },
    });
    await show();
    expect(await screen.findByText("Anyone can see this meet")).toBeTruthy();
    expect(screen.getByText("20 spots")).toBeTruthy(); // folded, but still shown
  });

  it("posts with just a name and a place", async () => {
    club("private");
    await show();
    expect(screen.queryByLabelText(/Spots/)).toBeNull();
    await fireEvent.changeText(screen.getByPlaceholderText("Cars and Coffee"), "Night meet");
    await fireEvent.changeText(screen.getByPlaceholderText("Search places"), "North side");
    await fireEvent.press(screen.getByRole("button", { name: "Create event" }));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(`/events/${EVENT}`));
    expect(mockCreate.mock.calls[0]![0]).toMatchObject({ title: "Night meet", club_id: CLUB, capacity: null });
  });

  it("opens the fold when the spots number is wrong", async () => {
    club("public");
    await show();
    await fireEvent.changeText(screen.getByPlaceholderText("Cars and Coffee"), "Night meet");
    await fireEvent.changeText(screen.getByPlaceholderText("Search places"), "North side");
    const fold = () => screen.getByRole("button", { name: "More options" });
    await fireEvent.press(fold());
    await fireEvent.changeText(screen.getByLabelText(/Spots/), "0");
    await fireEvent.press(fold());
    await fireEvent.press(screen.getByRole("button", { name: "Create event" }));
    expect(await screen.findByText("Use a number from 1 to 5000")).toBeTruthy();
    expect(mockCreate).not.toHaveBeenCalled();
  });
});
