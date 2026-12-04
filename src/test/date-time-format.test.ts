import { describe, expect, it } from "vitest";
import { formatAppDate, formatAppDateTime } from "@/lib/dateTime";

describe("localized date and time formatting", () => {
  it("formats date-only values as calendar dates without UTC day shifts", () => {
    expect(formatAppDate("2026-12-04", "en")).toContain("4");
    expect(formatAppDate("2026-12-04", "en")).toContain("2026");
    expect(formatAppDate("2026-12-04", "sq")).toContain("2026");
    expect(formatAppDate("2026-02-31", "en")).toBe("—");
  });

  it("formats timestamps with a readable local date and 24-hour time", () => {
    const formatted = formatAppDateTime("2026-12-04T09:07:00.000Z", "en");
    expect(formatted).toContain("2026");
    expect(formatted).toMatch(/09:07|10:07|08:07/);
  });

  it("returns a neutral placeholder for missing or invalid values", () => {
    expect(formatAppDate(null, "en")).toBe("—");
    expect(formatAppDateTime("not-a-date", "sq")).toBe("—");
  });
});
