import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export interface BillingFilter {
  status?: string;
  periodLabel?: string;
  projectId?: string;
}

export const billingRepository = {
  async findAll(filter: BillingFilter = {}) {
    const where: Prisma.BillingStatementWhereInput = {};
    if (filter.status && filter.status !== "ALL") {
      where.status = filter.status;
    }
    if (filter.periodLabel && filter.periodLabel !== "ALL") {
      where.periodLabel = filter.periodLabel;
    }
    if (filter.projectId && filter.projectId !== "ALL") {
      where.projectId = filter.projectId;
    }

    return prisma.billingStatement.findMany({
      where,
      orderBy: [{ periodLabel: "desc" }, { createdAt: "desc" }],
      include: {
        project: {
          select: { id: true, name: true, slug: true },
        },
        subscription: {
          select: {
            id: true,
            planName: true,
            clientName: true,
            billingModel: true,
            billingCycle: true,
            metricType: true,
          },
        },
      },
    });
  },

  async findById(id: string) {
    return prisma.billingStatement.findUnique({
      where: { id },
      include: {
        project: { select: { id: true, name: true, slug: true } },
        subscription: true,
      },
    });
  },

  async findBySubscriptionAndPeriod(subscriptionId: string, periodLabel: string) {
    return prisma.billingStatement.findFirst({
      where: { subscriptionId, periodLabel },
    });
  },

  async create(data: Prisma.BillingStatementUncheckedCreateInput) {
    return prisma.billingStatement.create({
      data,
      include: {
        project: { select: { id: true, name: true, slug: true } },
        subscription: {
          select: {
            id: true,
            planName: true,
            clientName: true,
            billingModel: true,
            billingCycle: true,
            metricType: true,
          },
        },
      },
    });
  },

  async update(id: string, data: Prisma.BillingStatementUpdateInput) {
    return prisma.billingStatement.update({
      where: { id },
      data,
      include: {
        project: { select: { id: true, name: true, slug: true } },
        subscription: {
          select: {
            id: true,
            planName: true,
            clientName: true,
            billingModel: true,
            billingCycle: true,
            metricType: true,
          },
        },
      },
    });
  },
};
