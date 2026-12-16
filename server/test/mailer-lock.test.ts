// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  clientQueryMock,
  clientReleaseMock,
  poolConnectMock,
  sendMailMock,
  createTransportMock,
} = vi.hoisted(() => ({
  clientQueryMock: vi.fn(),
  clientReleaseMock: vi.fn(),
  poolConnectMock: vi.fn(),
  sendMailMock: vi.fn(),
  createTransportMock: vi.fn(),
}));

vi.mock("../db.ts", () => ({
  pool: { connect: poolConnectMock },
  query: vi.fn(),
}));

vi.mock("nodemailer", () => ({
  default: { createTransport: createTransportMock },
}));

import { deliverQueued } from "../lib/mailer.ts";

const client = { query: clientQueryMock, release: clientReleaseMock };

beforeEach(() => {
  vi.clearAllMocks();
  process.env.MAIL_TRANSPORT = "smtp";
  process.env.SMTP_USER = "mailer@example.test";
  process.env.SMTP_PASS = "test-only-password";
  poolConnectMock.mockResolvedValue(client);
  createTransportMock.mockReturnValue({ sendMail: sendMailMock });
  sendMailMock.mockResolvedValue({});
});

describe("mail outbox replica coordination", () => {
  it("skips delivery when another API replica holds the advisory lock", async () => {
    clientQueryMock.mockResolvedValueOnce({ rows: [{ locked: false }] });

    await deliverQueued();

    expect(clientQueryMock).toHaveBeenCalledTimes(1);
    expect(sendMailMock).not.toHaveBeenCalled();
    expect(clientReleaseMock).toHaveBeenCalledOnce();
  });

  it("holds the advisory lock while sending and updates queued rows", async () => {
    clientQueryMock
      .mockResolvedValueOnce({ rows: [{ locked: true }] })
      .mockResolvedValueOnce({
        rows: [{ id: "mail-1", to_email: "family@example.test", subject: "Invite", body: "Hello" }],
      })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ pg_advisory_unlock: true }] });

    await deliverQueued();

    expect(sendMailMock).toHaveBeenCalledOnce();
    expect(clientQueryMock.mock.calls.some(([sql]) =>
      String(sql).includes("status = 'sent'")
    )).toBe(true);
    expect(clientQueryMock.mock.calls[clientQueryMock.mock.calls.length - 1]?.[0]).toContain("pg_advisory_unlock");
    expect(clientReleaseMock).toHaveBeenCalledOnce();
  });
});
