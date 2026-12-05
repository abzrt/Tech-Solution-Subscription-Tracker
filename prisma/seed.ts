import { PrismaClient } from "@prisma/client";
import crypto from "crypto";

const prisma = new PrismaClient();

function makeApiKey(prefix: string): string {
  return `ts_${prefix}_${crypto.randomBytes(16).toString("hex")}`;
}

async function main() {
  console.log("Seeding TECH Solution Subscription Tracker database...");

  // 1. Default AppSettings
  await prisma.appSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      githubUsername: "tech-solution-id",
      defaultCurrency: "IDR",
      usdToIdrRate: 16200,
      latencyThresholdMs: 800,
    },
  });

  // 2. Seed realistic SaaS projects
  const now = new Date();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 60 * 60 * 1000);
  const daysAgo = (d: number) => new Date(now.getTime() - d * 24 * 60 * 60 * 1000);

  const projectDefinitions = [
    {
      slug: "tech-pos-cloud",
      name: "TECH POS Cloud",
      description: "Multi-outlet cloud point-of-sale & inventory platform for F&B retail chains.",
      clientName: "PT Nusantara Kuliner Sejahtera",
      repoOwner: "tech-solution-id",
      repoName: "tech-pos-cloud",
      repoUrl: "https://github.com/tech-solution-id/tech-pos-cloud",
      isPrivate: true,
      defaultBranch: "main",
      language: "TypeScript",
      stars: 42,
      openIssues: 4,
      lastCommitAt: hoursAgo(3),
      productionUrl: "https://httpbin.org/status/200",
      status: "ACTIVE",
      ingestApiKey: makeApiKey("pos"),
    },
    {
      slug: "tech-hris-portal",
      name: "TECH HRIS Portal",
      description: "Employee attendance, payroll automation, and BPJS compliance portal.",
      clientName: "PT Karya Mandiri Digital",
      repoOwner: "tech-solution-id",
      repoName: "tech-hris-portal",
      repoUrl: "https://github.com/tech-solution-id/tech-hris-portal",
      isPrivate: true,
      defaultBranch: "main",
      language: "TypeScript",
      stars: 28,
      openIssues: 2,
      lastCommitAt: hoursAgo(11),
      productionUrl: "https://httpbin.org/status/200",
      status: "ACTIVE",
      ingestApiKey: makeApiKey("hris"),
    },
    {
      slug: "tech-invoice-api",
      name: "TECH Invoice & E-Faktur API",
      description: "High-throughput automated invoicing and e-Faktur tax integration gateway.",
      clientName: "Pacific FinTech Pte. Ltd.",
      repoOwner: "tech-solution-id",
      repoName: "tech-invoice-api",
      repoUrl: "https://github.com/tech-solution-id/tech-invoice-api",
      isPrivate: true,
      defaultBranch: "production",
      language: "Go",
      stars: 64,
      openIssues: 7,
      lastCommitAt: hoursAgo(6),
      productionUrl: "https://httpbin.org/status/200",
      status: "ACTIVE",
      ingestApiKey: makeApiKey("inv"),
    },
    {
      slug: "tech-crm-web",
      name: "TECH CRM & Omnichannel",
      description: "B2B sales pipeline, WhatsApp Business automation, and customer analytics.",
      clientName: "Sinar Logistik Group",
      repoOwner: "tech-solution-id",
      repoName: "tech-crm-web",
      repoUrl: "https://github.com/tech-solution-id/tech-crm-web",
      isPrivate: false,
      defaultBranch: "main",
      language: "TypeScript",
      stars: 95,
      openIssues: 11,
      lastCommitAt: daysAgo(2),
      productionUrl: "https://httpbin.org/status/200",
      status: "ACTIVE",
      ingestApiKey: makeApiKey("crm"),
    },
    {
      slug: "tech-warehouse-sync",
      name: "TECH Warehouse Sync",
      description: "Real-time ERP stock synchronization worker and barcode scanner API.",
      clientName: "Apex Global Logistics",
      repoOwner: "tech-solution-id",
      repoName: "tech-warehouse-sync",
      repoUrl: "https://github.com/tech-solution-id/tech-warehouse-sync",
      isPrivate: true,
      defaultBranch: "main",
      language: "Python",
      stars: 19,
      openIssues: 5,
      lastCommitAt: daysAgo(4),
      productionUrl: "https://httpbin.org/status/503",
      status: "MAINTENANCE",
      ingestApiKey: makeApiKey("wms"),
    },
  ];

  const projects: Record<string, { id: string; slug: string }> = {};

  for (const def of projectDefinitions) {
    const existing = await prisma.project.findUnique({ where: { slug: def.slug } });
    if (existing) {
      projects[def.slug] = { id: existing.id, slug: existing.slug };
    } else {
      const created = await prisma.project.create({ data: def });
      projects[def.slug] = { id: created.id, slug: created.slug };
    }
  }

  // Only seed telemetry/health/billing if empty so re-running seed is idempotent
  const existingHealthCount = await prisma.healthCheckLog.count();
  if (existingHealthCount === 0) {
    const healthRows: Array<{
      projectId: string;
      status: string;
      httpStatusCode: number | null;
      responseTimeMs: number;
      errorMessage: string | null;
      checkedAt: Date;
    }> = [];

    const latencyProfiles: Record<string, { base: number; jitter: number; degradedChance: number; downChance: number }> = {
      "tech-pos-cloud": { base: 145, jitter: 60, degradedChance: 0.04, downChance: 0 },
      "tech-hris-portal": { base: 210, jitter: 90, degradedChance: 0.05, downChance: 0 },
      "tech-invoice-api": { base: 95, jitter: 45, degradedChance: 0.03, downChance: 0 },
      "tech-crm-web": { base: 340, jitter: 180, degradedChance: 0.12, downChance: 0.04 },
      "tech-warehouse-sync": { base: 520, jitter: 350, degradedChance: 0.25, downChance: 0.15 },
    };

    // Generate 24 hourly health check points per project
    for (const slug of Object.keys(projects)) {
      const profile = latencyProfiles[slug];
      const projectId = projects[slug].id;
      for (let h = 23; h >= 0; h--) {
        const seedVal = ((h * 37 + slug.length * 13) % 100) / 100;
        let status = "UP";
        let httpStatusCode: number | null = 200;
        let responseTimeMs = Math.round(profile.base + seedVal * profile.jitter);
        let errorMessage: string | null = null;

        if (seedVal < profile.downChance) {
          status = "DOWN";
          httpStatusCode = 503;
          responseTimeMs = Math.round(1200 + seedVal * 800);
          errorMessage = "503 Service Unavailable - upstream worker timeout";
        } else if (seedVal < profile.downChance + profile.degradedChance) {
          status = "DEGRADED";
          httpStatusCode = 200;
          responseTimeMs = Math.round(850 + seedVal * 400);
          errorMessage = "High response latency above threshold";
        }

        healthRows.push({
          projectId,
          status,
          httpStatusCode,
          responseTimeMs,
          errorMessage,
          checkedAt: hoursAgo(h),
        });
      }
    }

    await prisma.healthCheckLog.createMany({ data: healthRows });
  }

  // 3. Seed Usage Metrics for current month
  const existingUsageCount = await prisma.usageMetric.count();
  if (existingUsageCount === 0) {
    const usageRows = [
      // tech-pos-cloud: TRANSACTIONS (tiered overage: 50,000 included, 64,200 used)
      { projectId: projects["tech-pos-cloud"].id, metricType: "TRANSACTIONS", quantity: 22400, metadata: JSON.stringify({ region: "id-jkt", outlets: 18 }), recordedAt: daysAgo(12) },
      { projectId: projects["tech-pos-cloud"].id, metricType: "TRANSACTIONS", quantity: 21800, metadata: JSON.stringify({ region: "id-jkt", outlets: 18 }), recordedAt: daysAgo(6) },
      { projectId: projects["tech-pos-cloud"].id, metricType: "TRANSACTIONS", quantity: 20000, metadata: JSON.stringify({ region: "id-sby", outlets: 12 }), recordedAt: daysAgo(1) },

      // tech-hris-portal: ACTIVE_USERS (fixed plan, tracked for visibility)
      { projectId: projects["tech-hris-portal"].id, metricType: "ACTIVE_USERS", quantity: 420, metadata: JSON.stringify({ department: "all" }), recordedAt: daysAgo(3) },

      // tech-invoice-api: API_CALLS (usage based in USD: 148,500 calls)
      { projectId: projects["tech-invoice-api"].id, metricType: "API_CALLS", quantity: 54000, metadata: JSON.stringify({ endpoint: "/v2/invoices" }), recordedAt: daysAgo(14) },
      { projectId: projects["tech-invoice-api"].id, metricType: "API_CALLS", quantity: 49500, metadata: JSON.stringify({ endpoint: "/v2/efaktur" }), recordedAt: daysAgo(7) },
      { projectId: projects["tech-invoice-api"].id, metricType: "API_CALLS", quantity: 45000, metadata: JSON.stringify({ endpoint: "/v2/invoices" }), recordedAt: daysAgo(1) },

      // tech-crm-web: ACTIVE_USERS (tiered overage in IDR: 100 included, 138 used)
      { projectId: projects["tech-crm-web"].id, metricType: "ACTIVE_USERS", quantity: 82, metadata: JSON.stringify({ tier: "sales" }), recordedAt: daysAgo(8) },
      { projectId: projects["tech-crm-web"].id, metricType: "ACTIVE_USERS", quantity: 56, metadata: JSON.stringify({ tier: "support" }), recordedAt: daysAgo(2) },

      // tech-warehouse-sync: API_CALLS (usage based in USD: 62,000 calls)
      { projectId: projects["tech-warehouse-sync"].id, metricType: "API_CALLS", quantity: 35000, metadata: JSON.stringify({ worker: "erp-sync" }), recordedAt: daysAgo(9) },
      { projectId: projects["tech-warehouse-sync"].id, metricType: "API_CALLS", quantity: 27000, metadata: JSON.stringify({ worker: "barcode-api" }), recordedAt: daysAgo(2) },
    ];

    await prisma.usageMetric.createMany({ data: usageRows });
  }

  // 4. Seed Multi-Model Subscription Plans & Billing Statements
  const existingSubCount = await prisma.subscriptionPlan.count();
  if (existingSubCount === 0) {
    const currentYear = now.getUTCFullYear();
    const currentMonth = now.getUTCMonth(); // 0-indexed

    const makePeriod = (monthOffset: number) => {
      const d = new Date(Date.UTC(currentYear, currentMonth + monthOffset, 1));
      const y = d.getUTCFullYear();
      const m = d.getUTCMonth();
      const label = `${y}-${String(m + 1).padStart(2, "0")}`;
      const start = new Date(Date.UTC(y, m, 1, 0, 0, 0));
      const end = new Date(Date.UTC(y, m + 1, 0, 23, 59, 59));
      return { label, start, end };
    };

    const prev2 = makePeriod(-2);
    const prev1 = makePeriod(-1);
    const curr = makePeriod(0);

    // Sub 1: TIERED_OVERAGE in IDR (TECH POS Cloud)
    const subPos = await prisma.subscriptionPlan.create({
      data: {
        projectId: projects["tech-pos-cloud"].id,
        planName: "Enterprise POS Tiered",
        clientName: "PT Nusantara Kuliner Sejahtera",
        billingModel: "TIERED_OVERAGE",
        billingCycle: "MONTHLY",
        currency: "IDR",
        baseFee: 8500000,
        includedUnits: 50000,
        overageRate: 150,
        unitRate: 0,
        metricType: "TRANSACTIONS",
        isActive: true,
        startDate: daysAgo(120),
      },
    });

    // Sub 2: FIXED in IDR (TECH HRIS Portal)
    const subHris = await prisma.subscriptionPlan.create({
      data: {
        projectId: projects["tech-hris-portal"].id,
        planName: "HRIS Dedicated Retainer",
        clientName: "PT Karya Mandiri Digital",
        billingModel: "FIXED",
        billingCycle: "MONTHLY",
        currency: "IDR",
        baseFee: 12000000,
        includedUnits: 0,
        overageRate: 0,
        unitRate: 0,
        metricType: "ACTIVE_USERS",
        isActive: true,
        startDate: daysAgo(180),
      },
    });

    // Sub 3: USAGE_BASED in USD (TECH Invoice API)
    const subInvoice = await prisma.subscriptionPlan.create({
      data: {
        projectId: projects["tech-invoice-api"].id,
        planName: "Pay-As-You-Go API Metering",
        clientName: "Pacific FinTech Pte. Ltd.",
        billingModel: "USAGE_BASED",
        billingCycle: "MONTHLY",
        currency: "USD",
        baseFee: 0,
        unitRate: 0.006,
        includedUnits: 0,
        overageRate: 0,
        metricType: "API_CALLS",
        isActive: true,
        startDate: daysAgo(90),
      },
    });

    // Sub 4: TIERED_OVERAGE in IDR (TECH CRM Web)
    const subCrm = await prisma.subscriptionPlan.create({
      data: {
        projectId: projects["tech-crm-web"].id,
        planName: "CRM Omnichannel Growth",
        clientName: "Sinar Logistik Group",
        billingModel: "TIERED_OVERAGE",
        billingCycle: "MONTHLY",
        currency: "IDR",
        baseFee: 6000000,
        includedUnits: 100,
        overageRate: 45000,
        unitRate: 0,
        metricType: "ACTIVE_USERS",
        isActive: true,
        startDate: daysAgo(150),
      },
    });

    // Sub 5: FIXED YEARLY in USD (TECH Warehouse Sync)
    const subWms = await prisma.subscriptionPlan.create({
      data: {
        projectId: projects["tech-warehouse-sync"].id,
        planName: "Warehouse Sync Annual License",
        clientName: "Apex Global Logistics",
        billingModel: "FIXED",
        billingCycle: "YEARLY",
        currency: "USD",
        baseFee: 4800,
        includedUnits: 0,
        overageRate: 0,
        unitRate: 0,
        metricType: "API_CALLS",
        isActive: true,
        startDate: daysAgo(60),
      },
    });

    // Seed historical & current Billing Statements
    await prisma.billingStatement.createMany({
      data: [
        // 2 months ago - PAID
        {
          subscriptionId: subPos.id,
          projectId: projects["tech-pos-cloud"].id,
          periodStart: prev2.start,
          periodEnd: prev2.end,
          periodLabel: prev2.label,
          usageTotal: 54000,
          baseAmount: 8500000,
          usageAmount: 0,
          overageAmount: 600000,
          totalAmount: 9100000,
          currency: "IDR",
          status: "PAID",
          paidAt: daysAgo(40),
        },
        {
          subscriptionId: subHris.id,
          projectId: projects["tech-hris-portal"].id,
          periodStart: prev2.start,
          periodEnd: prev2.end,
          periodLabel: prev2.label,
          usageTotal: 405,
          baseAmount: 12000000,
          usageAmount: 0,
          overageAmount: 0,
          totalAmount: 12000000,
          currency: "IDR",
          status: "PAID",
          paidAt: daysAgo(42),
        },
        {
          subscriptionId: subInvoice.id,
          projectId: projects["tech-invoice-api"].id,
          periodStart: prev2.start,
          periodEnd: prev2.end,
          periodLabel: prev2.label,
          usageTotal: 118000,
          baseAmount: 0,
          usageAmount: 708,
          overageAmount: 0,
          totalAmount: 708,
          currency: "USD",
          status: "PAID",
          paidAt: daysAgo(38),
        },
        // Last month - PAID / SENT
        {
          subscriptionId: subPos.id,
          projectId: projects["tech-pos-cloud"].id,
          periodStart: prev1.start,
          periodEnd: prev1.end,
          periodLabel: prev1.label,
          usageTotal: 59500,
          baseAmount: 8500000,
          usageAmount: 0,
          overageAmount: 1425000,
          totalAmount: 9925000,
          currency: "IDR",
          status: "PAID",
          paidAt: daysAgo(12),
        },
        {
          subscriptionId: subHris.id,
          projectId: projects["tech-hris-portal"].id,
          periodStart: prev1.start,
          periodEnd: prev1.end,
          periodLabel: prev1.label,
          usageTotal: 415,
          baseAmount: 12000000,
          usageAmount: 0,
          overageAmount: 0,
          totalAmount: 12000000,
          currency: "IDR",
          status: "PAID",
          paidAt: daysAgo(10),
        },
        {
          subscriptionId: subInvoice.id,
          projectId: projects["tech-invoice-api"].id,
          periodStart: prev1.start,
          periodEnd: prev1.end,
          periodLabel: prev1.label,
          usageTotal: 132000,
          baseAmount: 0,
          usageAmount: 792,
          overageAmount: 0,
          totalAmount: 792,
          currency: "USD",
          status: "SENT",
        },
        {
          subscriptionId: subCrm.id,
          projectId: projects["tech-crm-web"].id,
          periodStart: prev1.start,
          periodEnd: prev1.end,
          periodLabel: prev1.label,
          usageTotal: 124,
          baseAmount: 6000000,
          usageAmount: 0,
          overageAmount: 1080000,
          totalAmount: 7080000,
          currency: "IDR",
          status: "PAID",
          paidAt: daysAgo(9),
        },
        // Current month - DRAFT / SENT
        {
          subscriptionId: subPos.id,
          projectId: projects["tech-pos-cloud"].id,
          periodStart: curr.start,
          periodEnd: curr.end,
          periodLabel: curr.label,
          usageTotal: 64200,
          baseAmount: 8500000,
          usageAmount: 0,
          overageAmount: 2130000,
          totalAmount: 10630000,
          currency: "IDR",
          status: "SENT",
        },
        {
          subscriptionId: subHris.id,
          projectId: projects["tech-hris-portal"].id,
          periodStart: curr.start,
          periodEnd: curr.end,
          periodLabel: curr.label,
          usageTotal: 420,
          baseAmount: 12000000,
          usageAmount: 0,
          overageAmount: 0,
          totalAmount: 12000000,
          currency: "IDR",
          status: "DRAFT",
        },
        {
          subscriptionId: subInvoice.id,
          projectId: projects["tech-invoice-api"].id,
          periodStart: curr.start,
          periodEnd: curr.end,
          periodLabel: curr.label,
          usageTotal: 148500,
          baseAmount: 0,
          usageAmount: 891,
          overageAmount: 0,
          totalAmount: 891,
          currency: "USD",
          status: "DRAFT",
        },
        {
          subscriptionId: subCrm.id,
          projectId: projects["tech-crm-web"].id,
          periodStart: curr.start,
          periodEnd: curr.end,
          periodLabel: curr.label,
          usageTotal: 138,
          baseAmount: 6000000,
          usageAmount: 0,
          overageAmount: 1710000,
          totalAmount: 7710000,
          currency: "IDR",
          status: "DRAFT",
        },
        {
          subscriptionId: subWms.id,
          projectId: projects["tech-warehouse-sync"].id,
          periodStart: curr.start,
          periodEnd: curr.end,
          periodLabel: curr.label,
          usageTotal: 62000,
          baseAmount: 400,
          usageAmount: 0,
          overageAmount: 0,
          totalAmount: 400,
          currency: "USD",
          status: "SENT",
          notes: "Prorated monthly equivalent of annual license ($4,800/yr)",
        },
      ],
    });
  }

  console.log("Database seeded successfully!");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
