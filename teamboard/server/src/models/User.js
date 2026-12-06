import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    // SHA-256 hashes of active refresh tokens (one per device, max 5)
    refreshHashes: { type: [String], default: [] },
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);
