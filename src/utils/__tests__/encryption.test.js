import { describe, expect, it } from "vitest";
import { buildRevealPayload, decryptPayload, encryptPayload, readRevealPayload } from "../encryption";

const payload = () => buildRevealPayload("Design Team 🎄", { name: "Ravi" }, { name: "Meera Iyer" });

describe("reveal link encryption", () => {
  it("round-trips a single assignment", async () => {
    const token = await encryptPayload(payload());
    expect(readRevealPayload(await decryptPayload(token))).toEqual({ team: "Design Team 🎄", giver: "Ravi", recipient: "Meera Iyer" });
  });

  it("produces URL-safe tokens that don't leak names", async () => {
    const token = await encryptPayload(payload());
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    const raw = atob(token.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(token.length / 4) * 4, "="));
    expect(raw).not.toContain("Meera");
  });

  it("uses a fresh key each time", async () => {
    expect(await encryptPayload(payload())).not.toBe(await encryptPayload(payload()));
  });

  it("rejects tampered links", async () => {
    const token = await encryptPayload(payload());
    const last = token.at(-2) === "A" ? "B" : "A";
    const tampered = token.slice(0, -2) + last + token.at(-1);
    await expect(decryptPayload(tampered)).rejects.toThrow(/incomplete or was changed/);
  });

  it("rejects garbage", async () => {
    await expect(decryptPayload("hello")).rejects.toThrow(/not a valid/);
    await expect(decryptPayload("!!!")).rejects.toThrow();
  });
});
