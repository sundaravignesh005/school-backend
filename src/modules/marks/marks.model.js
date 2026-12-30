const mongoose = require('mongoose');

const marksSchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: true
  },
  examId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Exam',
    required: true
  },
  subjectId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
    required: true
  },
  theoryMarks: Number,
  practicalMarks: Number,
  totalMarks: {
    type: Number,
    required: true
  },
  grade: String,
  result: {
    type: String,
    enum: ['Pass', 'Fail', 'Absent']
  },
  remarks: String,
  isFinalized: {
    type: Boolean,
    default: false
  },
  finalizedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  finalizedAt: Date,
  enteredBy: {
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
marksSchema.index({ studentId: 1, examId: 1, subjectId: 1 }, { unique: true });
marksSchema.index({ examId: 1 });
marksSchema.index({ subjectId: 1 });
marksSchema.index({ isFinalized: 1 });
marksSchema.index({ deletedAt: 1 });

module.exports = mongoose.model('Marks', marksSchema);
