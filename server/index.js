import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import mongoose from 'mongoose'
import { runBootstrap } from './seedData.js'
import authRoutes from './routes/auth.js'
import subjectRoutes from './routes/subjects.js'
import staffRoutes from './routes/staff.js'
import studentRoutes from './routes/students.js'

const app = express()
const PORT = Number(process.env.PORT) || 5000

const configuredOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

function isDevLocalOrigin(origin) {
  if (!origin) return false
  try {
    const u = new URL(origin)
    return (u.hostname === 'localhost' || u.hostname === '127.0.0.1') && u.protocol === 'http:'
  } catch {
    return false
  }
}

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        return callback(null, true)
      }
      if (configuredOrigins.includes(origin) || isDevLocalOrigin(origin)) {
        return callback(null, true)
      }
      return callback(null, false)
    },
    credentials: true,
  }),
)
app.use(express.json())

app.get('/api/health', (_req, res) => {
  res.json({ ok: true })
})

app.use('/api/auth', authRoutes)
app.use('/api/subjects', subjectRoutes)
app.use('/api/staff', staffRoutes)
app.use('/api/students', studentRoutes)

app.use((err, _req, res, _next) => {
  console.error(err)
  res.status(500).json({ message: err.message || 'Server error' })
})

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/student_management'

mongoose
  .connect(uri)
  .then(async () => {
    await runBootstrap()
    app.listen(PORT, () => {
      console.log(`API listening on http://localhost:${PORT}`)
      const dbName = mongoose.connection.db?.databaseName
      if (dbName) console.log(`MongoDB database name: ${dbName}`)
    })
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message)
    process.exit(1)
  })
