import "./load-env";
import { parseArgs } from "node:util";
import { prisma } from "../packages/db";
import { generateTempPassword, hashPassword } from "../apps/web/src/lib/password";
import { R2025_POS } from "../prisma/seed-data/r2025-pos";

// npm run create-admin -- --department "Information Technology" --short IT --name "<HOD name>" --email <email>
// Creates the department (if new) and its first admin (HOD), with a one-time temporary password.

async function main() {
  const { values } = parseArgs({
    options: {
      department: { type: "string" },
      short: { type: "string" },
      name: { type: "string" },
      email: { type: "string" },
      designation: { type: "string", default: "Professor & Head" },
    },
  });
  const { department, short, name, email } = values;
  if (!department || !short || !name || !email) {
    console.error('Usage: npm run create-admin -- --department "Information Technology" --short IT --name "<HOD name>" --email <email>');
    process.exit(1);
  }
  const mail = email.trim().toLowerCase();

  if (await prisma.user.findUnique({ where: { email: mail } })) {
    console.error(`An account with ${mail} already exists. Nothing was changed.`);
    process.exit(1);
  }
  const existingAdmin = await prisma.user.findFirst({ where: { role: "ADMIN", department: { shortName: short } } });
  if (existingAdmin) {
    console.error(`The ${short} department already has an admin (${existingAdmin.email}). Nothing was changed.`);
    process.exit(1);
  }

  const dept = await prisma.department.upsert({
    where: { shortName: short },
    update: { hodName: name },
    create: { name: department, shortName: short, hodName: name },
  });

  // PSOs belong to a department. The texts we hold are the Information Technology PSOs.
  const reg = await prisma.regulation.findUnique({ where: { code: "R2025" } });
  let psoNote = "";
  if (reg && short === "IT") {
    for (const p of R2025_POS.filter((p) => p.kind === "PSO")) {
      const have = await prisma.pO.findFirst({ where: { regulationId: reg.id, departmentId: dept.id, code: p.code } });
      if (!have) await prisma.pO.create({ data: { regulationId: reg.id, departmentId: dept.id, code: p.code, kind: "PSO", title: p.title, text: p.text, order: p.order } });
    }
    psoNote = " IT PSO1-PSO3 added.";
  } else if (reg) {
    psoNote = ` No PSO texts are available for ${short} yet: the admin must add them.`;
  }

  const tempPassword = generateTempPassword();
  await prisma.user.create({
    data: {
      email: mail,
      name,
      designation: values.designation ?? "Professor & Head",
      role: "ADMIN",
      departmentId: dept.id,
      passwordHash: await hashPassword(tempPassword),
      mustChangePassword: true,
    },
  });

  console.log(`Admin created for ${dept.name}.${psoNote}`);
  console.log(`  Email:              ${mail}`);
  console.log(`  Temporary password: ${tempPassword}`);
  console.log("  It is shown only now. The admin must change it at the first login.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
