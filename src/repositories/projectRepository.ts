import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export interface ProjectFilter {
  search?: string;
  status?: string;
  language?: string;
}

export const projectRepository = {
  async findAll(filter: ProjectFilter = {}) {
    const where: Prisma.ProjectWhereInput = {};

    if (filter.status && filter.status !== "ALL") {
      where.status = filter.status;
    }

    if (filter.language && filter.language !== "ALL") {
      where.language = filter.language;
    }

    if (filter.search) {
      const q = filter.search.trim();
      if (q.length > 0) {
        where.OR = [
          { name: { contains: q } },
          { slug: { contains: q } },
          { description: { contains: q } },
          { clientName: { contains: q } },
          { repoName: { contains: q } },
        ];
      }
    }

    return prisma.project.findMany({
      where,
      orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
      include: {
        healthChecks: {
          orderBy: { checkedAt: "desc" },
          take: 1,
        },
        subscriptions: {
          where: { isActive: true },
          select: {
            id: true,
            planName: true,
            billingModel: true,
            billingCycle: true,
            currency: true,
            baseFee: true,
            unitRate: true,
            includedUnits: true,
            overageRate: true,
          },
        },
      },
    });
  },

  async findById(id: string) {
    return prisma.project.findUnique({
      where: { id },
      include: {
        healthChecks: {
          orderBy: { checkedAt: "desc" },
          take: 24,
        },
        subscriptions: {
          orderBy: { createdAt: "desc" },
        },
      },
    });
  },

  async findBySlug(slug: string) {
    return prisma.project.findUnique({ where: { slug } });
  },

  async findByApiKey(ingestApiKey: string) {
    return prisma.project.findUnique({ where: { ingestApiKey } });
  },

  async findByRepo(repoOwner: string, repoName: string) {
    return prisma.project.findFirst({
      where: { repoOwner, repoName },
    });
  },

  async findWithProductionUrl(projectId?: string) {
    const where: Prisma.ProjectWhereInput = {
      productionUrl: { not: null },
      ...(projectId ? { id: projectId } : { status: { not: "ARCHIVED" } }),
    };

    return prisma.project.findMany({
      where,
      orderBy: { name: "asc" },
    });
  },

  async create(data: Prisma.ProjectCreateInput) {
    return prisma.project.create({ data });
  },

  async update(id: string, data: Prisma.ProjectUpdateInput) {
    return prisma.project.update({
      where: { id },
      data,
    });
  },

  async delete(id: string) {
    return prisma.project.delete({ where: { id } });
  },

  async getDistinctLanguages(): Promise<string[]> {
    const rows = await prisma.project.findMany({
      where: { language: { not: null } },
      select: { language: true },
      distinct: ["language"],
      orderBy: { language: "asc" },
    });
    return rows.map((r) => r.language).filter((l): l is string => Boolean(l));
  },
};
