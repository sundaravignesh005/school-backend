const mongoose = require('mongoose');

const receiptSchema = new mongoose.Schema({
  receiptNumber: {
    type: String,
    required: true,
    unique: true
  },
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: true
  },
  paymentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Payment',
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  paymentMode: {
    type: String,
    required: true
  },
  receiptDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  academicYearId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AcademicYear',
    required: true
  },
  issuedBy: {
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
receiptSchema.index({ receiptNumber: 1 });
receiptSchema.index({ studentId: 1 });
receiptSchema.index({ paymentId: 1 });
receiptSchema.index({ receiptDate: 1 });
receiptSchema.index({ deletedAt: 1 });

module.exports = mongoose.model('Receipt', receiptSchema);
