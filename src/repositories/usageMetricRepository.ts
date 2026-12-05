import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export const usageMetricRepository = {
  async create(data: Prisma.UsageMetricUncheckedCreateInput) {
    return prisma.usageMetric.create({
      data,
      include: {
        project: { select: { id: true, name: true, slug: true } },
      },
    });
  },

  async sumByProjectAndType(
    projectId: string,
    metricType: string,
    start: Date,
    end: Date
  ): Promise<number> {
    const agg = await prisma.usageMetric.aggregate({
      where: {
        projectId,
        metricType,
        recordedAt: {
          gte: start,
          lte: end,
        },
      },
      _sum: { quantity: true },
    });
    return agg._sum.quantity ?? 0;
  },

  async findRecent(options: { projectId?: string; limit?: number } = {}) {
    return prisma.usageMetric.findMany({
      where: options.projectId ? { projectId: options.projectId } : undefined,
      orderBy: { recordedAt: "desc" },
      take: options.limit ?? 50,
      include: {
        project: { select: { id: true, name: true, slug: true } },
      },
    });
  },
};
