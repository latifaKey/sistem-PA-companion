import { prisma } from './prisma';

/**
 * Ensures there is at least one Project (and User) in the connected database.
 * If the database is connected but empty, creates a default User + Project
 * so all write endpoints (POST/PATCH/DELETE) work reliably out of the box.
 */
export async function getOrCreateDefaultProject() {
  const existing = await prisma.project.findFirst({
    orderBy: { createdAt: 'desc' },
  });

  if (existing) {
    return existing;
  }

  let user = await prisma.user.findFirst({
    orderBy: { createdAt: 'asc' },
  });

  if (!user) {
    user = await prisma.user.create({
      data: {
        name: 'Latifa Keysha',
        email: 'latifa.keysha@ti.pnp.ac.id',
        password: 'default-hashed-password',
        nim: '2211082001',
        prodi: 'D4 Teknologi Rekayasa Perangkat Lunak',
        institution: 'Politeknik Negeri Padang',
        role: 'STUDENT',
      },
    });
  }

  return prisma.project.create({
    data: {
      userId: user.id,
      title:
        'Pengembangan Sistem Pemetaan Distribusi dan Tren Topik Tugas Akhir Mahasiswa D4 TRPL pada SITA Menggunakan Latent Dirichlet Allocation (LDA)',
      shortTitle: 'Pemetaan Topik TA TRPL - LDA',
      academicYear: '2026/2027',
      semester: 'Genap',
      category: 'D4 TRPL (Reguler & Alih Kredit)',
      status: 'IN_PROGRESS',
      overallProgress: 42,
    },
  });
}
