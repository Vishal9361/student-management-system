import express from 'express'
import mongoose from 'mongoose'
import Staff from '../models/Staff.js'
import User from '../models/User.js'
import Student from '../models/Student.js'
import bcrypt from 'bcryptjs'
import { requireAuth, requireRoles } from '../middleware/auth.js'
import { toSchoolEmail, assertValidSchoolPassword } from '../utils/authRules.js'

const router = express.Router()

router.get('/', requireAuth, requireRoles('admin'), async (_req, res) => {
  const list = await Staff.find().populate('subjectIds').sort({ name: 1 })
  res.json(list)
})

router.get('/mine', requireAuth, requireRoles('staff'), async (req, res) => {
  if (!req.user.staffId) {
    return res.status(400).json({ message: 'Staff profile not linked' })
  }
  const staff = await Staff.findById(req.user.staffId).populate('subjectIds')
  if (!staff) {
    return res.status(404).json({ message: 'Staff not found' })
  }
  res.json(staff)
})

router.post('/', requireAuth, requireRoles('admin'), async (req, res) => {
  const { name, subjectIds, email, password } = req.body
  if (!name?.trim()) {
    return res.status(400).json({ message: 'Name is required' })
  }
  if (!email?.trim() || !password) {
    return res.status(400).json({ message: 'Staff login username (or full @school.edu email) and password are required' })
  }

  let emailNorm
  try {
    emailNorm = toSchoolEmail(email)
    assertValidSchoolPassword(password)
  } catch (e) {
    return res.status(400).json({ message: e.message })
  }

  const ids = Array.isArray(subjectIds) ? subjectIds.filter(Boolean) : []
  const staff = await Staff.create({
    name: name.trim(),
    subjectIds: ids.map((id) => new mongoose.Types.ObjectId(id)),
  })

  const hash = await bcrypt.hash(String(password), 10)
  try {
    await User.create({
      email: emailNorm,
      password: hash,
      role: 'staff',
      staffId: staff._id,
    })
  } catch (e) {
    await Staff.findByIdAndDelete(staff._id)
    if (e.code === 11000) {
      return res.status(400).json({ message: 'That email is already registered' })
    }
    throw e
  }

  const populated = await Staff.findById(staff._id).populate('subjectIds')
  res.status(201).json(populated)
})

router.put('/:id', requireAuth, requireRoles('admin'), async (req, res) => {
  const { name, subjectIds } = req.body
  const update = {}
  if (name != null) update.name = String(name).trim()
  if (Array.isArray(subjectIds)) {
    update.subjectIds = subjectIds.filter(Boolean).map((id) => new mongoose.Types.ObjectId(id))
  }
  const staff = await Staff.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true }).populate(
    'subjectIds',
  )
  if (!staff) {
    return res.status(404).json({ message: 'Staff not found' })
  }
  res.json(staff)
})

router.delete('/:id', requireAuth, requireRoles('admin'), async (req, res) => {
  const staff = await Staff.findById(req.params.id)
  if (!staff) {
    return res.status(404).json({ message: 'Staff not found' })
  }
  await User.deleteMany({ staffId: staff._id })
  await Student.updateMany({ assignedStaffId: staff._id }, { $set: { assignedStaffId: null } })
  await Staff.findByIdAndDelete(staff._id)
  res.json({ ok: true })
})

export default router
