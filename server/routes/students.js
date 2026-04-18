import express from 'express'
import mongoose from 'mongoose'
import Student from '../models/Student.js'
import User from '../models/User.js'
import Staff from '../models/Staff.js'
import Subject from '../models/Subject.js'
import bcrypt from 'bcryptjs'
import { requireAuth, requireRoles } from '../middleware/auth.js'
import { toSchoolEmail, assertValidSchoolPassword } from '../utils/authRules.js'

const router = express.Router()

function normalizeMarks(marks) {
  if (!Array.isArray(marks)) return []
  const out = []
  for (const m of marks) {
    if (!m?.subjectId) continue
    const score = Number(m.score)
    if (Number.isNaN(score) || score < 0 || score > 100) {
      throw new Error('Each mark needs a valid score between 0 and 100')
    }
    out.push({
      subjectId: new mongoose.Types.ObjectId(m.subjectId),
      score,
    })
  }
  return out
}

router.get('/me', requireAuth, requireRoles('student'), async (req, res) => {
  if (!req.user.studentId) {
    return res.status(400).json({ message: 'Student profile not linked' })
  }
  const student = await Student.findById(req.user.studentId).populate('assignedStaffId').populate('marks.subjectId')
  if (!student) {
    return res.status(404).json({ message: 'Student not found' })
  }
  res.json(student)
})

router.get('/', requireAuth, requireRoles('admin', 'staff'), async (_req, res) => {
  const list = await Student.find().populate('assignedStaffId').populate('marks.subjectId').sort({ name: 1 })
  res.json(list)
})

router.get('/:id', requireAuth, async (req, res) => {
  const student = await Student.findById(req.params.id).populate('assignedStaffId').populate('marks.subjectId')
  if (!student) {
    return res.status(404).json({ message: 'Student not found' })
  }
  if (req.user.role === 'student') {
    if (req.user.studentId !== student._id.toString()) {
      return res.status(403).json({ message: 'Forbidden' })
    }
  }
  if (req.user.role === 'admin' || req.user.role === 'staff') {
    return res.json(student)
  }
  return res.status(403).json({ message: 'Forbidden' })
})

router.post('/', requireAuth, requireRoles('admin', 'staff'), async (req, res) => {
  const { name, email, marks, emailLogin, password, assignedStaffId } = req.body
  if (!name?.trim()) {
    return res.status(400).json({ message: 'Name is required' })
  }
  let normalizedMarks = []
  try {
    normalizedMarks = normalizeMarks(marks)
  } catch (e) {
    return res.status(400).json({ message: e.message })
  }
  let staffRef = null
  if (assignedStaffId) {
    const s = await Staff.findById(assignedStaffId)
    if (!s) {
      return res.status(400).json({ message: 'Invalid assigned staff' })
    }
    staffRef = s._id
  }
  if (req.user.role === 'staff' && req.user.staffId) {
    staffRef = new mongoose.Types.ObjectId(req.user.staffId)
  }

  let loginEmail = null
  if (req.user.role === 'admin' && emailLogin?.trim() && password) {
    try {
      loginEmail = toSchoolEmail(emailLogin)
      assertValidSchoolPassword(password)
    } catch (e) {
      return res.status(400).json({ message: e.message })
    }
  } else if (req.user.role === 'admin' && (emailLogin?.trim() || password)) {
    return res.status(400).json({ message: 'Provide both student login username and password, or leave both empty.' })
  }

  const doc = {
    name: name.trim(),
    email: email?.trim() ? String(email).toLowerCase() : undefined,
    marks: normalizedMarks,
    assignedStaffId: staffRef,
  }
  const student = await Student.create(doc)

  if (loginEmail) {
    const hash = await bcrypt.hash(String(password), 10)
    try {
      await User.create({
        email: loginEmail,
        password: hash,
        role: 'student',
        studentId: student._id,
      })
    } catch (e) {
      await Student.findByIdAndDelete(student._id)
      if (e.code === 11000) {
        return res.status(400).json({ message: 'That login email is already registered' })
      }
      throw e
    }
  }

  const populated = await Student.findById(student._id).populate('assignedStaffId').populate('marks.subjectId')
  res.status(201).json(populated)
})

router.put('/:id', requireAuth, requireRoles('admin', 'staff'), async (req, res) => {
  const { name, email, marks, assignedStaffId } = req.body
  const update = {}
  if (name != null) update.name = String(name).trim()
  if (email !== undefined) update.email = email?.trim() ? String(email).toLowerCase() : ''
  if (marks != null) {
    try {
      update.marks = normalizeMarks(marks)
    } catch (e) {
      return res.status(400).json({ message: e.message })
    }
  }
  if (assignedStaffId !== undefined && req.user.role === 'admin') {
    if (assignedStaffId) {
      const s = await Staff.findById(assignedStaffId)
      if (!s) {
        return res.status(400).json({ message: 'Invalid assigned staff' })
      }
      update.assignedStaffId = s._id
    } else {
      update.assignedStaffId = null
    }
  }

  const student = await Student.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true })
    .populate('assignedStaffId')
    .populate('marks.subjectId')
  if (!student) {
    return res.status(404).json({ message: 'Student not found' })
  }
  res.json(student)
})

router.delete('/:id', requireAuth, requireRoles('admin', 'staff'), async (req, res) => {
  const student = await Student.findById(req.params.id)
  if (!student) {
    return res.status(404).json({ message: 'Student not found' })
  }
  if (req.user.role === 'staff' && req.user.staffId) {
    // Staff may delete any student per requirements
  }
  await User.deleteMany({ studentId: student._id })
  await Student.findByIdAndDelete(student._id)
  res.json({ ok: true })
})

router.patch('/:id/assign-staff', requireAuth, requireRoles('admin'), async (req, res) => {
  const { staffId } = req.body
  let assigned = null
  if (staffId) {
    const staff = await Staff.findById(staffId)
    if (!staff) {
      return res.status(400).json({ message: 'Invalid staff' })
    }
    assigned = staff._id
  }
  const student = await Student.findByIdAndUpdate(
    req.params.id,
    { assignedStaffId: assigned },
    { new: true },
  )
    .populate('assignedStaffId')
    .populate('marks.subjectId')
  if (!student) {
    return res.status(404).json({ message: 'Student not found' })
  }
  res.json(student)
})

router.patch('/:id/marks', requireAuth, requireRoles('admin', 'staff'), async (req, res) => {
  const { marks } = req.body
  let normalized = []
  try {
    normalized = normalizeMarks(marks ?? [])
  } catch (e) {
    return res.status(400).json({ message: e.message })
  }
  for (const m of normalized) {
    const sub = await Subject.findById(m.subjectId)
    if (!sub) {
      return res.status(400).json({ message: `Invalid subject id: ${m.subjectId}` })
    }
  }
  const student = await Student.findByIdAndUpdate(
    req.params.id,
    { marks: normalized },
    { new: true, runValidators: true },
  )
    .populate('assignedStaffId')
    .populate('marks.subjectId')
  if (!student) {
    return res.status(404).json({ message: 'Student not found' })
  }
  res.json(student)
})

export default router
