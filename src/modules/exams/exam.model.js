const mongoose = require('mongoose');

const examSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  code: {
    type: String,
    required: true
  },
  examType: {
    type: String,
    enum: ['Term', 'UnitTest', 'Quarterly', 'HalfYearly', 'Annual', 'Model'],
    required: true
  },
  academicYearId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AcademicYear',
    required: true
  },
  classIds: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Class'
  }],
  startDate: {
    type: Date,
    required: true
  },
  endDate: {
    type: Date,
    required: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdBy: {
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
examSchema.index({ academicYearId: 1 });
examSchema.index({ examType: 1 });
examSchema.index({ isActive: 1 });
examSchema.index({ deletedAt: 1 });

module.exports = mongoose.model('Exam', examSchema);
