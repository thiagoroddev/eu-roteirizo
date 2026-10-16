import { describe, expect, it } from "vitest";
import { createCampaignLogger } from "./campaignLogger";

function captureDestination(lines: string[]): { write: (line: string) => void } {
  return { write: (line) => lines.push(line) };
}

describe("logger Pino da CLI de campanhas", () => {
  it("emite JSON em níveis adequados com categoria/eventos fixos e preserva rua/número operacionais", () => {
    const lines: string[] = [];
    const logger = createCampaignLogger(captureDestination(lines));

    logger.info({ event: "campaign.started", seed: 750075, runs: 10, street: "Rua Sintética", number: "42" }, "campaign.started");
    logger.error({ event: "campaign.failed", errorType: "Error" }, "campaign.failed");

    const events = lines.map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({
      level: 30,
      name: "routingLab.campaign",
      category: "routingLab.campaign",
      event: "campaign.started",
      msg: "campaign.started",
      seed: 750075,
      runs: 10,
      street: "Rua Sintética",
      number: "42",
    });
    expect(events[1]).toMatchObject({
      level: 50,
      name: "routingLab.campaign",
      category: "routingLab.campaign",
      event: "campaign.failed",
      msg: "campaign.failed",
      errorType: "Error",
    });
    expect(lines.join("\n")).not.toContain("synthetic-private-value");
  });
});
