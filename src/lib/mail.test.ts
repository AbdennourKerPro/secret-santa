import { describe, expect, it } from "vitest";
import { reminderMail } from "./mail";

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
