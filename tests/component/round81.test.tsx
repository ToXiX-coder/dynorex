import AsyncStorage from "@react-native-async-storage/async-storage";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import QuickLog from "@/app/(tabs)/garage/[vehicleId]/mods/quick";
import { AuthContext, type AuthState } from "@/features/auth/AuthProvider";
import { HideCostsRow } from "@/features/garage/HideCostsRow";
import { setCostsHidden, useMoney } from "@/features/garage/moneyPrivacy";
import { quickLogs, unfinished } from "@/features/mods/quickLogs";
import { CoverHost } from "@/features/receipts/CoverHost";
import { pickReceipt } from "@/features/receipts/coverStore";
import { EmotoCheck } from "@/features/tools/EmotoCheck";
import { Text } from "react-native";

const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true) };
jest.mock("expo-router", () => ({
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => ({ vehicleId: "v1" }),
}));
jest.mock("react-native-safe-area-context", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock("expo-crypto", () => ({ randomUUID: () => "ref-1" }));
jest.mock("@/services/analytics", () => ({ analytics: { track: jest.fn() } }));

type Any = (...a: unknown[]) => Promise<unknown>;
const mockPick = jest.fn<Any>();
const mockUpload = jest.fn((..._a: unknown[]) => ({
  promise: Promise.resolve({ ok: true, data: { path: "p" } }),
  cancel: async () => {},
}));
const mockRegister = jest.fn<Any>(async () => ({ ok: true, data: {} }));
jest.mock("@/services/media/photos", () => ({
  pickPhoto: (...a: unknown[]) => mockPick(...a),
  uploadPhoto: (...a: unknown[]) => mockUpload(...a),
  registerPhoto: (...a: unknown[]) => mockRegister(...a),
}));
const mockBurn = jest.fn<Any>();
jest.mock("@/features/receipts/burnBoxes", () => ({ burnBoxes: (...a: unknown[]) => mockBurn(...a) }));
const mockCreate = jest.fn<Any>();
jest.mock("@/features/garage/buildService", () => ({
  buildService: {
    getVehicle: async () => ({ ok: true, data: { kind: "car" } }),
    createMod: (...a: unknown[]) => mockCreate(...a),
  },
}));

const photo = { uri: "file:///original.jpg", width: 1000, height: 2000, source: "camera" };
const covered = { ...photo, uri: "file:///covered.jpg" };
const auth = { status: "signedIn", user: { id: "u1" } } as unknown as AuthState;

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  mockPick.mockResolvedValue({ ok: true, data: photo });
  mockCreate.mockResolvedValue({ ok: true, data: "mod-1" });
});

describe("cover a receipt (D-81)", () => {
  const openEditor = async () => {
    await render(<CoverHost />);
    let result!: ReturnType<typeof pickReceipt>;
    await act(async () => {
      result = pickReceipt("camera");
    });
    await screen.findByText("Cover anything private");
    return { result };
  };
  const pressed = (name: string) => act(async () => void fireEvent.press(screen.getByRole("button", { name })));

  it("returns the photo with the boxes burned in, never the original", async () => {
    mockBurn.mockResolvedValue(covered);
    const { result } = await openEditor();
    await pressed("Cover top");
    await pressed("Cover bottom");
    await pressed("Undo");
    await pressed("Cover and use");
    expect(await result).toEqual({ ok: true, data: covered });
    expect(mockBurn.mock.calls[0]![1]).toEqual([{ x: 0, y: 0, w: 1, h: 0.25 }]);
    await waitFor(() => expect(screen.queryByText("Cover anything private")).toBeNull());
  });

  it("adds nothing when covering fails, and cancel gives nothing back", async () => {
    mockBurn.mockRejectedValue(new Error("no"));
    const { result } = await openEditor();
    await pressed("Cover top");
    await pressed("Cover and use");
    expect(await screen.findByText(/nothing was added/)).toBeTruthy();
    await pressed("Cancel");
    expect(await result).toEqual({ ok: true, data: null });
  });

  it("uses the photo as it is when there's nothing to cover", async () => {
    const { result } = await openEditor();
    await pressed("Use photo");
    expect(await result).toEqual({ ok: true, data: photo });
    expect(mockBurn).not.toHaveBeenCalled();
  });
});

describe("quick log (D-82)", () => {
  const show = () =>
    render(
      <AuthContext.Provider value={auth}>
        <QuickLog />
      </AuthContext.Provider>,
    );
  const press = (name: string) => act(async () => void fireEvent.press(screen.getByRole("button", { name })));
  const type = (t: string) => act(async () => void fireEvent.changeText(screen.getByLabelText(/What was it/), t));

  it("saves one line and the receipt as an In Progress mod to finish later", async () => {
    await show();
    await press("Snap receipt");
    await type("BC coilovers");
    expect(screen.getByText("Goes under Suspension")).toBeTruthy();
    await press("Save");
    expect(await screen.findByText("Logged")).toBeTruthy();
    expect(mockCreate.mock.calls[0]![1]).toMatchObject({
      name: "BC coilovers",
      category: "suspension",
      status: "in_progress",
      cost_minor: null,
    });
    await waitFor(() => expect(mockRegister).toHaveBeenCalled());
    expect(mockRegister.mock.calls[0]![0]).toMatchObject({ kind: "receipt", vehicleId: "v1", modId: "mod-1" });
    expect(await quickLogs.list("u1")).toEqual(["mod-1"]);
  });

  it("asks for a category only when the name doesn't say, and never guesses one", async () => {
    await show();
    await type("zzz thing");
    await press("Save");
    expect(await screen.findByText("Pick a category")).toBeTruthy();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("lists only quick logs that are still In Progress", () => {
    const mods = [
      { id: "a", status: "in_progress" },
      { id: "b", status: "complete" },
      { id: "c", status: "in_progress" },
    ];
    expect(unfinished(["a", "b", "gone"], mods).map((m) => m.id)).toEqual(["a"]);
  });
});

describe("hide costs (D-83)", () => {
  const Amount = () => <Text>{useMoney().money(123400, "USD")}</Text>;
  it("covers amounts everywhere at once and remembers it", async () => {
    await render(
      <>
        <HideCostsRow />
        <Amount />
      </>,
    );
    expect(await screen.findByText(/1,234\.00/)).toBeTruthy();
    await act(async () => void fireEvent(screen.getByLabelText("Hide costs"), "valueChange", true));
    expect(screen.queryByText(/1,234/)).toBeNull();
    expect(await AsyncStorage.getItem("dynorex:hide-costs:v1")).toBe("1");
    await act(async () => setCostsHidden(false));
    expect(screen.getByText(/1,234\.00/)).toBeTruthy();
  });
});

describe("used e-moto check (D-84)", () => {
  it("turns answers into questions and never calls a bike fine", async () => {
    await render(<EmotoCheck />);
    expect(screen.queryByText("Search Bike Index for it")).toBeNull();
    await act(async () => void fireEvent.changeText(screen.getByLabelText(/Number on the frame/), "UB25-00042"));
    expect(screen.getByText("Search Bike Index for it")).toBeTruthy();
    await act(async () => void fireEvent.changeText(screen.getByLabelText(/Volts, fully charged/), "62"));
    await act(async () => void fireEvent.changeText(screen.getByLabelText(/Volts on the charger/), "67.2"));
    expect(screen.getByText(/62 V at full charge is under/)).toBeTruthy();
    expect(screen.getByText(/Still to check/)).toBeTruthy();
    expect(screen.getByText(/not an inspection/)).toBeTruthy();
  });
});
