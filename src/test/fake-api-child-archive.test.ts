import { beforeEach, describe, expect, it } from "vitest";
import { fakeApi, resetFakeApi } from "@/test/support/fakeApi";

beforeEach(() => {
  resetFakeApi();
});

const ids = (entries: unknown[]) => entries.map((entry) => (entry as { id?: string }).id);

describe("fake API child archiving", () => {
  it("hides archived children from family access while preserving history and allowing restoration", async () => {
    await fakeApi.login("555-0101", "emma123");

    const familyBefore = await fakeApi.getFamilySession();

    expect(ids(familyBefore.children)).toContain("child-1");
    expect(ids(familyBefore.assignments)).toContain("hw-1");

    await fakeApi.deleteChild("child-1");

    const familyAfterArchive = await fakeApi.getFamilySession();
    const staffAssignmentsAfterArchive = await fakeApi.listAssignments();

    expect(ids(familyAfterArchive.children)).not.toContain("child-1");
    expect(ids(familyAfterArchive.assignments)).not.toContain("hw-1");

    // Staff history must remain available after the child is archived.
    expect(ids(staffAssignmentsAfterArchive.assignments)).toContain("hw-1");

    await fakeApi.restoreChild("child-1");

    const familyAfterRestore = await fakeApi.getFamilySession();

    expect(ids(familyAfterRestore.children)).toContain("child-1");
    expect(ids(familyAfterRestore.assignments)).toContain("hw-1");
  });
});
