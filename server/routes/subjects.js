import express from 'express'
import Subject from '../models/Subject.js'
import { requireAuth, requireRoles } from '../middleware/auth.js'

const router = express.Router()

router.get('/', requireAuth, async (_req, res) => {
  const list = await Subject.find().sort({ name: 1 })
  res.json(list)
})

router.post('/', requireAuth, requireRoles('admin'), async (req, res) => {
  const { name, description } = req.body
  if (!name?.trim()) {
    return res.status(400).json({ message: 'Subject name is required' })
  }
  const subject = await Subject.create({ name: name.trim(), description: description ?? '' })
  res.status(201).json(subject)
})

router.put('/:id', requireAuth, requireRoles('admin'), async (req, res) => {
  const { name, description } = req.body
  const update = {}
  if (name !== undefined) update.name = String(name).trim()
  if (description !== undefined) update.description = description
  const subject = await Subject.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true })
  if (!subject) {
    return res.status(404).json({ message: 'Subject not found' })
  }
  res.json(subject)
})

router.delete('/:id', requireAuth, requireRoles('admin'), async (req, res) => {
  const deleted = await Subject.findByIdAndDelete(req.params.id)
  if (!deleted) {
    return res.status(404).json({ message: 'Subject not found' })
  }
  res.json({ ok: true })
})

export default router
