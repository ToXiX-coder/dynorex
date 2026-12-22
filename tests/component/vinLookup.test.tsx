import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { readVinReport, SAMPLE_ROW, SAMPLE_VIN } from "@/domain/vinReport";
import { peekVinPrefill, setVinPrefill } from "@/features/tools/vinHandoff";
import { VinLookup } from "@/features/tools/VinLookup";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }));
type Any = (...a: unknown[]) => Promise<unknown>;
const mockVin = jest.fn<Any>();
const mockRecalls = jest.fn<Any>();
jest.mock("@/services/nhtsa", () => ({
  lookupVin: (...a: unknown[]) => mockVin(...a),
  recallsFor: (...a: unknown[]) => mockRecalls(...a),
}));

const type = (v: string) => fireEvent.changeText(screen.getByLabelText("VIN"), v);
const look = () => fireEvent.press(screen.getByRole("button", { name: "Look up" }));

describe("VIN lookup (D-85)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setVinPrefill(null);
    mockVin.mockResolvedValue({ ok: true, report: readVinReport(SAMPLE_ROW) });
    mockRecalls.mockResolvedValue({ ok: true, items: [] });
  });

  it("sends nothing until there's a whole VIN", async () => {
    await render(<VinLookup />);
    await type("1HGCM8");
    await look();
    expect(screen.getByText(/This has 6/)).toBeTruthy();
    expect(mockVin).not.toHaveBeenCalled();
  });

  it("shows the vehicle and its limits, then hands it to Add vehicle without a VIN in the link", async () => {
    await render(<VinLookup />);
    await type(SAMPLE_VIN);
    await look();
    expect(await screen.findByText("2003 Honda Accord")).toBeTruthy();
    expect(screen.getByText(/doesn't cover theft, accidents/)).toBeTruthy();
    expect(await screen.findByText(/lists none under the name/)).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Add to my garage" }));
    expect(mockPush).toHaveBeenCalledWith("/garage/new");
    expect(peekVinPrefill()).toMatchObject({ vin: SAMPLE_VIN, kind: "car", make: "Honda", model: "Accord" });
  });

  it("says when recalls couldn't load, never that there are none", async () => {
    mockRecalls.mockResolvedValue({ ok: false });
    await render(<VinLookup />);
    await type(SAMPLE_VIN);
    await look();
    expect(await screen.findByText("Couldn't load recalls.")).toBeTruthy();
    expect(screen.queryByText(/lists none/)).toBeNull();
  });

  it("drops an answer for a VIN that has since been changed", async () => {
    let answer: (v: unknown) => void = () => {};
    mockVin.mockReturnValue(new Promise((r) => (answer = r)));
    await render(<VinLookup />);
    await type(SAMPLE_VIN);
    await look();
    await type("JF1VA1C60G9812345");
    await act(async () => answer({ ok: true, report: readVinReport(SAMPLE_ROW) }));
    await waitFor(() => expect(screen.queryByText("2003 Honda Accord")).toBeNull());
  });
});
