import "dotenv/config";
import { prisma } from "./client";

async function main() {
  console.log("Seeding database...");

  // Seed plans
  const plans = [
    {
      name: "Free",
      description: "Perfect for individuals getting started",
      priceMonthly: 0,
      priceYearly: 0,
      maxUsers: 1,
      maxApiCalls: 1000,
      maxStorage: BigInt(104857600), // 100MB
      isPublic: true,
      isEnterprise: false,
      trialDays: 0,
      features: JSON.stringify([
        { name: "1 User", enabled: true },
        { name: "1,000 API Calls/mo", enabled: true },
        { name: "100MB Storage", enabled: true },
        { name: "Community Support", enabled: true },
        { name: "Email Support", enabled: false },
        { name: "SSO", enabled: false },
      ]),
    },
    {
      name: "Pro",
      description: "For growing teams",
      priceMonthly: 2900, // $29
      priceYearly: 29000, // $290/year
      maxUsers: 10,
      maxApiCalls: 50000,
      maxStorage: BigInt(10737418240), // 10GB
      isPublic: true,
      isEnterprise: false,
      trialDays: 14,
      features: JSON.stringify([
        { name: "10 Users", enabled: true },
        { name: "50,000 API Calls/mo", enabled: true },
        { name: "10GB Storage", enabled: true },
        { name: "Community Support", enabled: true },
        { name: "Priority Email Support", enabled: true },
        { name: "SSO", enabled: false },
      ]),
    },
    {
      name: "Enterprise",
      description: "For large organizations",
      priceMonthly: 9900, // $99
      priceYearly: 99000, // $990/year
      maxUsers: 100,
      maxApiCalls: 500000,
      maxStorage: BigInt(107374182400), // 100GB
      isPublic: true,
      isEnterprise: true,
      trialDays: 14,
      features: JSON.stringify([
        { name: "100 Users", enabled: true },
        { name: "500,000 API Calls/mo", enabled: true },
        { name: "100GB Storage", enabled: true },
        { name: "24/7 Support", enabled: true },
        { name: "Dedicated Account Manager", enabled: true },
        { name: "SSO/SAML", enabled: true },
      ]),
    },
  ];

  for (const plan of plans) {
    await prisma.plan.upsert({
      where: { name: plan.name },
      update: plan,
      create: plan,
    });
    console.log(`✓ Plan created: ${plan.name}`);
  }

  // Seed system config
  await prisma.systemConfig.upsert({
    where: { key: "app_version" },
    update: {},
    create: {
      key: "app_version",
      value: "1.0.0",
      description: "Current application version",
    },
  });

  console.log("Seeding completed!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
