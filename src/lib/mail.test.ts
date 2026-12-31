import { afterEach, describe, expect, it, vi } from "vitest";
import { invitationMail, reminderMail, sendMails } from "./mail";

const batch = vi.hoisted(() => vi.fn());
vi.mock("resend", () => ({ Resend: class { batch = { send: batch }; } }));

const event = { santaName: "Noël du bureau", participantName: "Léa", organizerName: "Karim", exchangeDate: "2027-12-16", budget: 15, currency: "EUR" };

describe("invitationMail", () => {
  it("dit qui invite, à quoi, et ce qu’il faut faire", () => {
    const mail = invitationMail({ ...event, url: "https://santa.test/x", hasAccount: false });
    expect(mail.subject).toBe("Karim t’invite au Secret Santa « Noël du bureau »");
    for (const body of [mail.html, mail.text]) {
      expect(body).toContain("Bonjour Léa");
      expect(body).toContain("Créer mon compte");
      expect(body).toContain("valable 7 jours");
    }
    const known = invitationMail({ ...event, url: "https://santa.test/x", hasAccount: true });
    expect(known.text).toContain("Me connecter");
    expect(known.text).not.toContain("7 jours");
  });
});

describe("sendMails", () => {
  const mails = Array.from({ length: 130 }, (_, i) => ({ to: `p${i}@example.com`, subject: "s", html: "h", text: "t" }));
  afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); batch.mockReset(); });

  it("regroupe les envois et signale chaque adresse refusée", async () => {
    vi.stubEnv("RESEND_API_KEY", "test");
    batch.mockResolvedValueOnce({ data: { data: [], errors: [{ index: 2, message: "adresse invalide" }] }, error: null })
      .mockResolvedValueOnce({ data: null, error: { name: "daily_quota_exceeded", message: "quota" } });
    const results = await sendMails(mails);
    expect(batch.mock.calls.map(([list]) => list.length)).toEqual([100, 30]);
    expect(results).toHaveLength(130);
    expect(results.slice(0, 100).flatMap((e, i) => e ? [[i, e.quota]] : [])).toEqual([[2, false]]);
    expect(results.slice(100).every((e) => e?.quota)).toBe(true);
  });

  it("réessaie une fois avec la même clé quand Resend est occupé", async () => {
    vi.stubEnv("RESEND_API_KEY", "test");
    vi.useFakeTimers();
    batch.mockResolvedValueOnce({ data: null, error: { name: "rate_limit_exceeded", message: "trop vite" } })
      .mockResolvedValueOnce({ data: { data: [] }, error: null });
    const sending = sendMails(mails.slice(0, 2));
    await vi.runAllTimersAsync();
    expect(await sending).toEqual([null, null]);
    expect(batch.mock.calls[0][1].idempotencyKey).toBe(batch.mock.calls[1][1].idempotencyKey);
  });
});

describe("reminderMail", () => {
  const mail = reminderMail({
    santaName: "Noël <famille>", participantName: "Karim", organizerName: "Abdennour",
    exchangeDate: "2026-12-24", budget: 30, currency: "EUR", url: "https://santa.test/cadeau/abc",
  });

  it("gives the personal link in both versions", () => {
    expect(mail.html).toContain('href="https://santa.test/cadeau/abc"');
    expect(mail.text).toContain("https://santa.test/cadeau/abc");
  });

  it("escapes event data in the HTML", () => {
    expect(mail.html).toContain("Noël &lt;famille&gt;");
    expect(mail.html).not.toContain("<famille>");
  });

  it("says it is a reminder", () => {
    expect(mail.subject).toMatch(/rappel/i);
  });
});
