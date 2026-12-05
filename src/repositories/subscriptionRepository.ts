import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export const subscriptionRepository = {
  async findAll(onlyActive: boolean = false) {
    return prisma.subscriptionPlan.findMany({
      where: onlyActive ? { isActive: true } : undefined,
      orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
      include: {
        project: {
          select: { id: true, name: true, slug: true, status: true },
        },
      },
    });
  },

  async findById(id: string) {
    return prisma.subscriptionPlan.findUnique({
      where: { id },
      include: {
        project: {
          select: { id: true, name: true, slug: true, status: true },
        },
      },
    });
  },

  async create(data: Prisma.SubscriptionPlanUncheckedCreateInput) {
    return prisma.subscriptionPlan.create({
      data,
      include: {
        project: {
          select: { id: true, name: true, slug: true, status: true },
        },
      },
    });
  },

  async update(id: string, data: Prisma.SubscriptionPlanUpdateInput) {
    return prisma.subscriptionPlan.update({
      where: { id },
      data,
      include: {
        project: {
          select: { id: true, name: true, slug: true, status: true },
        },
      },
    });
  },

  async delete(id: string) {
    return prisma.subscriptionPlan.delete({ where: { id } });
  },
};
