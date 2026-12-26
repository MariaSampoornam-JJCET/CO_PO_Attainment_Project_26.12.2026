import "../scripts/load-env";
import { prisma } from "../packages/db";
import { R2025_GRADES } from "./seed-data/r2025-grades";
import { R2025_POS } from "./seed-data/r2025-pos";

/** Seeds regulation R2025, its grade table and PO1-PO11. Safe to run again. */
async function main() {
  const reg = await prisma.regulation.upsert({
    where: { code: "R2025" },
    update: {},
    create: {
      code: "R2025",
      patternKey: "R2025",
      defaultSeeWeight: 0.6,
      poTargetPct: 60,
      coTargetPct: 80,
      seeCutGrade: "B",
    },
  });

  for (const [i, g] of R2025_GRADES.entries()) {
    await prisma.gradeMap.upsert({
      where: { regulationId_grade: { regulationId: reg.id, grade: g.grade } },
      update: { gradePoint: g.gradePoint, markRange: g.markRange, meaning: g.meaning, isFail: g.isFail, order: i },
      create: { regulationId: reg.id, ...g, order: i },
    });
  }

  // POs are common to the regulation. PSOs belong to a department (see create-admin).
  for (const p of R2025_POS.filter((p) => p.kind === "PO")) {
    const existing = await prisma.pO.findFirst({ where: { regulationId: reg.id, departmentId: null, code: p.code } });
    if (existing) {
      await prisma.pO.update({ where: { id: existing.id }, data: { title: p.title, text: p.text, order: p.order } });
    } else {
      await prisma.pO.create({ data: { regulationId: reg.id, departmentId: null, code: p.code, kind: "PO", title: p.title, text: p.text, order: p.order } });
    }
  }

  const counts = {
    regulations: await prisma.regulation.count(),
    grades: await prisma.gradeMap.count({ where: { regulationId: reg.id } }),
    pos: await prisma.pO.count({ where: { regulationId: reg.id, kind: "PO" } }),
  };
  console.log("Seed done:", JSON.stringify(counts));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
