const mongoose = require('mongoose');

const sectionSchema = new mongoose.Schema({
  classId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Class',
    required: true
  },
  name: {
    type: String,
    required: true
  },
  capacity: {
    type: Number,
    required: true
  },
  currentEnrollment: {
    type: Number,
    default: 0
  },
  deletedAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

// Indexes
sectionSchema.index({ classId: 1, name: 1 });
sectionSchema.index({ deletedAt: 1 });
sectionSchema.index({ classId: 1, name: 1, deletedAt: 1 }, { unique: true });

module.exports = mongoose.model('Section', sectionSchema);
