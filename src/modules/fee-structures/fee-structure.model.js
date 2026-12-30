const mongoose = require('mongoose');

const feeItemSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  isOptional: {
    type: Boolean,
    default: false
  }
}, { _id: false });

const feeStructureSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  classId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Class',
    required: true
  },
  academicYearId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AcademicYear',
    required: true
  },
  items: [feeItemSchema],
  totalAmount: {
    type: Number,
    required: true
  },
  dueDate: Date,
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
feeStructureSchema.index({ classId: 1, academicYearId: 1 });
feeStructureSchema.index({ isActive: 1 });
feeStructureSchema.index({ deletedAt: 1 });

module.exports = mongoose.model('FeeStructure', feeStructureSchema);
