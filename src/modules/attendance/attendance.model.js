const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: true
  },
  sectionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Section',
    required: true
  },
  date: {
    type: Date,
    required: true
  },
  status: {
    type: String,
    enum: ['Present', 'Absent', 'Late', 'HalfDay', 'Leave'],
    required: true
  },
  remarks: String,
  markedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  deletedAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

// Indexes
attendanceSchema.index({ studentId: 1, date: 1 });
attendanceSchema.index({ sectionId: 1, date: 1 });
attendanceSchema.index({ date: 1 });
attendanceSchema.index({ deletedAt: 1 });
attendanceSchema.index({ studentId: 1, date: 1, deletedAt: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);
