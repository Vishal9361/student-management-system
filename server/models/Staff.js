import mongoose from 'mongoose'

const staffSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    subjectIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Subject' }],
  },
  { timestamps: true },
)

export default mongoose.model('Staff', staffSchema)
