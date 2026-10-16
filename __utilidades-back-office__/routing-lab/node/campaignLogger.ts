import pino, { type DestinationStream, type Logger } from "pino";

export const CAMPAIGN_LOG_CATEGORY = "routingLab.campaign";

export interface CampaignLogger {
  info(fields: Readonly<Record<string, unknown>>, message: string): void;
  error(fields: Readonly<Record<string, unknown>>, message: string): void;
}

export function createCampaignLogger(destination?: DestinationStream): CampaignLogger {
  const output = destination ?? pino.destination({ dest: process.stderr.fd, sync: true });
  const logger: Logger = pino(
    {
      name: CAMPAIGN_LOG_CATEGORY,
      level: "info",
      base: { category: CAMPAIGN_LOG_CATEGORY },
    },
    output
  );
  return {
    info: (fields, message) => logger.info(fields, message),
    error: (fields, message) => logger.error(fields, message),
  };
}
