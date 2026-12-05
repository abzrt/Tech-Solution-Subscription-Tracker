import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

const DEFAULT_SETTINGS_ID = "default";

export const settingsRepository = {
  async get() {
    return prisma.appSettings.upsert({
      where: { id: DEFAULT_SETTINGS_ID },
      update: {},
      create: {
        id: DEFAULT_SETTINGS_ID,
        githubUsername: process.env.GITHUB_USERNAME || "",
        defaultCurrency: "IDR",
        usdToIdrRate: 16200,
        latencyThresholdMs: 800,
      },
    });
  },

  async update(data: Prisma.AppSettingsUpdateInput) {
    return prisma.appSettings.upsert({
      where: { id: DEFAULT_SETTINGS_ID },
      update: data,
      create: {
        id: DEFAULT_SETTINGS_ID,
        githubUsername:
          typeof data.githubUsername === "string" ? data.githubUsername : "",
        defaultCurrency:
          typeof data.defaultCurrency === "string" ? data.defaultCurrency : "IDR",
        usdToIdrRate:
          typeof data.usdToIdrRate === "number" ? data.usdToIdrRate : 16200,
        latencyThresholdMs:
          typeof data.latencyThresholdMs === "number"
            ? data.latencyThresholdMs
            : 800,
      },
    });
  },
};
