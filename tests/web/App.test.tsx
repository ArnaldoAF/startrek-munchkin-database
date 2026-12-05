import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../../src/App";

describe("Star Trek Munchkin Database App", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/");
  });

  it("renders all 1,056 indexed cards and filters by syntax query", () => {
    render(<App />);
    expect(screen.getByText(/1,056 Cards Indexed/i)).toBeInTheDocument();

    const searchInput = screen.getByRole("searchbox", { name: /card search query/i });
    fireEvent.change(searchInput, { target: { value: "t:opponent level>=20" } });

    expect(screen.getAllByText(/\bQ\b/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/V'GER/i).length).toBeGreaterThanOrEqual(1);
  });

  it("switches between Images, Full, List, and Text display modes", () => {
    render(<App />);
    const searchInput = screen.getByRole("searchbox", { name: /card search query/i });
    fireEvent.change(searchInput, { target: { value: "name:NCC-1701-A t:opponent -era:kelvin" } });

    // Switch to List table
    fireEvent.click(screen.getByRole("button", { name: /^list$/i }));
    const table = screen.getByRole("table");
    expect(within(table).getByText("NCC-1701-A")).toBeInTheDocument();

    // Switch to Full view (shows Bad Stuff text)
    fireEvent.click(screen.getByRole("button", { name: /^full$/i }));
    expect(screen.getByText(/Your starship is destroyed/i)).toBeInTheDocument();

    // Switch to Text view (no card thumbnails inside results region)
    fireEvent.click(screen.getByRole("button", { name: /^text$/i }));
    const resultsRegion = screen.getByTestId("results-region");
    expect(within(resultsRegion).queryAllByRole("img")).toHaveLength(0);
    expect(within(resultsRegion).getByText(/NCC-1701-A/)).toBeInTheDocument();
  });

  it("filters using the Advanced Search form and resets cleanly", () => {
    render(<App />);
    const advPanel = screen.getByTestId("advanced-filters");
    const borgBtn = within(advPanel).getByRole("button", { name: /^borg\b/i });
    fireEvent.click(borgBtn);

    const searchInput = screen.getByRole("searchbox", { name: /card search query/i }) as HTMLInputElement;
    expect(searchInput.value).toContain("faction:borg");

    const resetBtn = screen.getByRole("button", { name: /reset/i });
    fireEvent.click(resetBtn);
    expect(searchInput.value).toBe("");
  });

  it("opens the Card Detail modal on card click and closes on Escape", () => {
    render(<App />);
    const searchInput = screen.getByRole("searchbox", { name: /card search query/i });
    fireEvent.change(searchInput, { target: { value: "name:PHASER TYPE-1B" } });

    const cardBtn = screen.getByRole("button", { name: /PHASER TYPE-1B/i });
    fireEvent.click(cardBtn);

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText(/Kelvin Universe Opponents/i)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
