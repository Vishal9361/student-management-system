import express from 'express'
import User from '../models/User.js'
import Staff from '../models/Staff.js'
import Student from '../models/Student.js'
import { requireAuth, signToken } from '../middleware/auth.js'
import { toSchoolEmail, isValidSchoolPassword } from '../utils/authRules.js'

const router = express.Router()

router.post('/login', async (req, res) => {
  try {
    const { role, email, password } = req.body ?? {}
    const passwordPlain = String(password ?? '').trim()
    if (!role || !email || !passwordPlain) {
      return res.status(400).json({ message: 'Role, username (or full @school.edu email), and password are required' })
    }
    const normalizedRole = String(role).toLowerCase().trim()
    if (!['admin', 'staff', 'student'].includes(normalizedRole)) {
      return res.status(400).json({ message: 'Invalid role' })
    }

    let emailNorm
    try {
      emailNorm = toSchoolEmail(email)
    } catch (e) {
      return res.status(400).json({ message: e.message || 'Invalid login email' })
    }

    if (!isValidSchoolPassword(passwordPlain)) {
      return res.status(400).json({
        message:
          'Password must be at least 6 characters, use only letters and digits, and include exactly one digit (e.g. Welcome1).',
      })
    }

    const user = await User.findOne({ email: emailNorm })
    if (!user) {
      console.warn('[auth] login: no user for', emailNorm)
      return res.status(401).json({
        message:
          'Invalid username or password. If the database is empty or outdated, stop the API and run: npm run seed',
      })
    }
    const ok = await user.comparePassword(passwordPlain)
    if (!ok) {
      console.warn('[auth] login: wrong password for', emailNorm)
      return res.status(401).json({
        message:
          'Invalid username or password. Try password Welcome1 for admin. If it still fails, run: npm run seed — or set REPAIR_DEMO_LOGIN=1 once in server/.env and restart.',
      })
    }
    if (user.role !== normalizedRole) {
      return res.status(403).json({
        message: 'Selected role does not match this account. Choose the correct role.',
      })
    }

    const idStr = user._id.toString()
    const payload = {
      sub: idStr,
      userId: idStr,
      role: user.role,
    }
    if (user.staffId) payload.staffId = user.staffId.toString()
    if (user.studentId) payload.studentId = user.studentId.toString()

    const token = signToken(payload)

    let profile = null
    if (user.role === 'staff' && user.staffId) {
      profile = await Staff.findById(user.staffId).populate('subjectIds')
    } else if (user.role === 'student' && user.studentId) {
      profile = await Student.findById(user.studentId).populate('assignedStaffId').populate('marks.subjectId')
    }

    res.json({
      token,
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
        staffId: user.staffId,
        studentId: user.studentId,
        profile,
      },
    })
  } catch (err) {
    console.error('POST /login', err)
    res.status(500).json({ message: 'Login failed. Try again later.' })
  }
})

router.get('/me', requireAuth, async (req, res) => {
  try {
    const userId = req.user?.sub ?? req.user?.userId ?? req.user?.id ?? req.user?._id
    if (!userId) {
      return res.status(401).json({ message: 'Invalid token payload' })
    }
    const user = await User.findById(userId).select('-password')
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }
    let profile = null
    if (user.role === 'staff' && user.staffId) {
      profile = await Staff.findById(user.staffId).populate('subjectIds')
    } else if (user.role === 'student' && user.studentId) {
      profile = await Student.findById(user.studentId).populate('assignedStaffId').populate('marks.subjectId')
    }
    res.json({
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
        staffId: user.staffId,
        studentId: user.studentId,
        profile,
      },
    })
  } catch (err) {
    console.error('GET /me', err)
    res.status(500).json({ message: 'Could not load session' })
  }
})

export default router
