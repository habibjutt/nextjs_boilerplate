import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

// Creates the "plan" permissions (read/create/update) and gives them to the admin role.
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

const permissions = [
  { action: 'read', description: 'View plans and pricing' },
  { action: 'create', description: 'Create plans' },
  { action: 'update', description: 'Edit and archive plans' },
];

async function main() {
  const adminRoles = await prisma.role.findMany({ where: { OR: [{ name: { equals: 'admin', mode: 'insensitive' } }, { isSystem: true }] } });
  for (const p of permissions) {
    const perm = await prisma.permission.upsert({
      where: { resource_action: { resource: 'plan', action: p.action } },
      update: {},
      create: { name: `plan.${p.action}`, description: p.description, resource: 'plan', action: p.action },
    });
    for (const role of adminRoles) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } },
        update: {},
        create: { roleId: role.id, permissionId: perm.id },
      });
    }
    console.log(`plan.${p.action} ready, granted to: ${adminRoles.map((r) => r.name).join(', ') || '(no admin role found)'}`);
  }
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); await pool.end(); });
