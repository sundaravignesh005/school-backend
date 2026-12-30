const mongoose = require('mongoose');

const studentGuardianSchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: true
  },
  guardianId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Guardian',
    required: true
  },
  isPrimary: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Indexes
studentGuardianSchema.index({ studentId: 1 });
studentGuardianSchema.index({ guardianId: 1 });
studentGuardianSchema.index({ studentId: 1, guardianId: 1 }, { unique: true });

module.exports = mongoose.model('StudentGuardian', studentGuardianSchema);
