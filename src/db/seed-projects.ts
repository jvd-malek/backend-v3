import { db } from './index.js';
import { projects } from './schema/project.js';
import { eq } from 'drizzle-orm';

const projectsData = [
  {
    slug: 'neynegar',
    name: 'نی‌نگار',
    frontendUrl: process.env.NEYNEGAR_FRONTEND_URL || 'http://localhost:3000',
    isActive: true,
  },
  {
    slug: 'naghshnegar',
    name: 'نقش‌نگار',
    frontendUrl: process.env.NAGHSHNEGAR_FRONTEND_URL || 'http://localhost:3000',
    isActive: true,
  },
];

async function seedProjects() {
  console.log('🌱 Seeding projects...');

  for (const project of projectsData) {
    const existing = await db
      .select()
      .from(projects)
      .where(eq(projects.slug, project.slug))
      .limit(1);

    if (existing.length === 0) {
      await db.insert(projects).values(project);
      console.log(`✅ Created project: ${project.slug}`);
    } else {
      console.log(`⏭️ Project already exists: ${project.slug}`);
    }
  }

  console.log('✅ Seeding complete!');
  process.exit(0);
}

seedProjects().catch((error) => {
  console.error('❌ Seeding failed:', error);
  process.exit(1);
});