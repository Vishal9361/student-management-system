import bcrypt from 'bcryptjs'
import Subject from './models/Subject.js'
import Staff from './models/Staff.js'
import Student from './models/Student.js'
import User from './models/User.js'

/** Full demo data — call only when mongoose is connected. */
export async function seedAll() {
  await User.deleteMany({})
  await Student.deleteMany({})
  await Staff.deleteMany({})
  await Subject.deleteMany({})

  const subjects = await Subject.insertMany([
    { name: 'Mathematics', description: 'Algebra, geometry, and arithmetic.' },
    { name: 'Science', description: 'Physics, chemistry, and biology basics.' },
    { name: 'English', description: 'Grammar, reading, and writing.' },
  ])

  const [math, science, english] = subjects

  const adminHash = await bcrypt.hash('Welcome1', 10)
  await User.create({
    email: 'admin@school.edu',
    password: adminHash,
    role: 'admin',
  })

  const staff = await Staff.create({
    name: 'Ms. Sharma',
    subjectIds: [math._id, science._id],
  })
  const staffHash = await bcrypt.hash('Teacher1', 10)
  await User.create({
    email: 'staff@school.edu',
    password: staffHash,
    role: 'staff',
    staffId: staff._id,
  })

  const student1 = await Student.create({
    name: 'Arun Kumar',
    email: 'arun@student.edu',
    marks: [
      { subjectId: math._id, score: 88 },
      { subjectId: science._id, score: 79 },
    ],
    assignedStaffId: staff._id,
  })
  const student2 = await Student.create({
    name: 'Bina Shah',
    email: 'bina@student.edu',
    marks: [
      { subjectId: math._id, score: 92 },
      { subjectId: science._id, score: 85 },
      { subjectId: english._id, score: 90 },
    ],
    assignedStaffId: staff._id,
  })

  const s1Hash = await bcrypt.hash('Scholar1', 10)
  const s2Hash = await bcrypt.hash('Learner1', 10)
  await User.create({
    email: 'arun@school.edu',
    password: s1Hash,
    role: 'student',
    studentId: student1._id,
  })
  await User.create({
    email: 'bina@school.edu',
    password: s2Hash,
    role: 'student',
    studentId: student2._id,
  })
}

/**
 * If the database has no users, run full seed (demo accounts).
 * Set SKIP_AUTO_SEED=1 to disable. In production, set AUTO_SEED_EMPTY_DB=1 to allow.
 */
export async function ensureSeededIfEmpty() {
  const n = await User.countDocuments()
  if (n > 0) return

  if (process.env.SKIP_AUTO_SEED === '1') {
    console.warn('[bootstrap] No users in DB. Run: npm run seed (or unset SKIP_AUTO_SEED)')
    return
  }

  const isProd = process.env.NODE_ENV === 'production'
  if (isProd && process.env.AUTO_SEED_EMPTY_DB !== '1') {
    console.warn(
      '[bootstrap] No users in DB. Set AUTO_SEED_EMPTY_DB=1 once, or run npm run seed on the server.',
    )
    return
  }

  console.warn('[bootstrap] Empty database — creating demo users (admin / Welcome1, …)')
  await seedAll()
  console.warn('[bootstrap] Demo data ready. Admin: username admin, password Welcome1, role Administrator.')
}

/** If there is no admin user row, add one (does not fix wrong passwords). */
export async function ensureDemoAdminExists() {
  if (process.env.SKIP_AUTO_SEED === '1') return
  const admin = await User.findOne({ email: 'admin@school.edu' })
  if (admin) return

  const isProd = process.env.NODE_ENV === 'production'
  if (isProd && process.env.AUTO_SEED_EMPTY_DB !== '1') return

  const hash = await bcrypt.hash('Welcome1', 10)
  await User.create({
    email: 'admin@school.edu',
    password: hash,
    role: 'admin',
  })
  console.warn('[bootstrap] Added missing admin@school.edu (username admin, password Welcome1).')
}

/** Set REPAIR_DEMO_LOGIN=1 once to reset admin password to Welcome1 (fixes old hashes). */
export async function repairDemoAdminPasswordIfRequested() {
  if (process.env.REPAIR_DEMO_LOGIN !== '1') return
  const hash = await bcrypt.hash('Welcome1', 10)
  const existing = await User.findOne({ email: 'admin@school.edu' })
  if (existing) {
    existing.password = hash
    existing.role = 'admin'
    await existing.save()
  } else {
    await User.create({ email: 'admin@school.edu', password: hash, role: 'admin' })
  }
  console.warn('[bootstrap] REPAIR_DEMO_LOGIN: admin@school.edu password reset to Welcome1')
}

export async function runBootstrap() {
  await ensureSeededIfEmpty()
  await ensureDemoAdminExists()
  await repairDemoAdminPasswordIfRequested()
}
