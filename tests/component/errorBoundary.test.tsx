import { expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { AppErrorBoundary } from "@/components/feedback/AppErrorBoundary";

it("a crashed screen says so and can be tried again", async () => {
  const retry = jest.fn(async () => {});
  await render(<AppErrorBoundary error={new Error("boom")} retry={retry} />);
  expect(screen.getByText("Something broke on our end")).toBeTruthy();
  expect(screen.queryByText(/boom/)).toBeNull();
  await fireEvent.press(screen.getByText("Retry"));
  expect(retry).toHaveBeenCalledTimes(1);
});
