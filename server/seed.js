import 'dotenv/config'
import mongoose from 'mongoose'
import { seedAll } from './seedData.js'

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/student_management'

async function run() {
  await mongoose.connect(uri)
  await seedAll()
  console.log('Seed complete. Usernames use @school.edu — passwords: letters + exactly one digit (min 6 chars).')
  console.log('Admin:    username admin     / Welcome1')
  console.log('Staff:    username staff     / Teacher1')
  console.log('Student:  username arun      / Scholar1')
  console.log('Student:  username bina      / Learner1')
  await mongoose.disconnect()
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
