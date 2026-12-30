const mongoose = require('mongoose');

const noticeSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true
  },
  content: {
    type: String,
    required: true
  },
  category: {
    type: String,
    enum: ['General', 'Academic', 'Event', 'Holiday', 'Exam', 'Fee', 'Urgent'],
    default: 'General'
  },
  targetAudience: {
    type: String,
    enum: ['All', 'Students', 'Parents', 'Teachers', 'Staff'],
    default: 'All'
  },
  targetClasses: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Class'
  }],
  publishDate: {
    type: Date,
    required: true
  },
  expiryDate: Date,
  isActive: {
    type: Boolean,
    default: true
  },
  attachments: {
    type: [String],
    default: []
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
noticeSchema.index({ category: 1 });
noticeSchema.index({ targetAudience: 1 });
noticeSchema.index({ publishDate: 1 });
noticeSchema.index({ isActive: 1 });
noticeSchema.index({ deletedAt: 1 });

module.exports = mongoose.model('Notice', noticeSchema);
