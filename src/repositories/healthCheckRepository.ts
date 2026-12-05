import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export const healthCheckRepository = {
  async create(data: Prisma.HealthCheckLogUncheckedCreateInput) {
    return prisma.healthCheckLog.create({
      data,
      include: {
        project: {
          select: { id: true, name: true, slug: true, productionUrl: true },
        },
      },
    });
  },

  async findRecent(options: { projectId?: string; since?: Date; limit?: number } = {}) {
    const where: Prisma.HealthCheckLogWhereInput = {};
    if (options.projectId) {
      where.projectId = options.projectId;
    }
    if (options.since) {
      where.checkedAt = { gte: options.since };
    }

    return prisma.healthCheckLog.findMany({
      where,
      orderBy: { checkedAt: "desc" },
      take: options.limit ?? 200,
      include: {
        project: {
          select: { id: true, name: true, slug: true, productionUrl: true },
        },
      },
    });
  },

  async findSince(since: Date, projectId?: string) {
    return prisma.healthCheckLog.findMany({
      where: {
        checkedAt: { gte: since },
        ...(projectId ? { projectId } : {}),
      },
      orderBy: { checkedAt: "asc" },
      include: {
        project: {
          select: { id: true, name: true, slug: true },
        },
      },
    });
  },

  async findLatestIssues(limit: number = 10) {
    return prisma.healthCheckLog.findMany({
      where: {
        status: { in: ["DOWN", "DEGRADED"] },
      },
      orderBy: { checkedAt: "desc" },
      take: limit,
      include: {
        project: {
          select: { id: true, name: true, slug: true, productionUrl: true },
        },
      },
    });
  },
};
