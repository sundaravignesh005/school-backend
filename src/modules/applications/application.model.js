const mongoose = require('mongoose');

const applicationSchema = new mongoose.Schema({
  applicationNumber: {
    type: String,
    required: true,
    unique: true
  },
  enquiryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Enquiry'
  },
  admissionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admission'
  },
  firstName: {
    type: String,
    required: true
  },
  lastName: {
    type: String,
    required: true
  },
  dateOfBirth: {
    type: Date,
    required: true
  },
  gender: {
    type: String,
    enum: ['Male', 'Female', 'Other'],
    required: true
  },
  classAppliedFor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Class',
    required: true
  },
  academicYearId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AcademicYear',
    required: true
  },
  
  // Parent/Guardian details
  fatherName: String,
  fatherPhone: String,
  fatherEmail: String,
  fatherOccupation: String,
  motherName: String,
  motherPhone: String,
  motherEmail: String,
  motherOccupation: String,
  
  // Address
  addressLine1: {
    type: String,
    required: true
  },
  addressLine2: String,
  city: {
    type: String,
    required: true
  },
  state: {
    type: String,
    required: true
  },
  pincode: {
    type: String,
    required: true
  },
  
  // Application status
  status: {
    type: String,
    enum: ['Submitted', 'UnderReview', 'Approved', 'Rejected', 'Withdrawn'],
    default: 'Submitted'
  },
  applicationDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  reviewedAt: Date,
  remarks: String,

  // Status transition history (audit trail)
  statusHistory: [{
    status: {
      type: String,
      enum: ['Submitted', 'UnderReview', 'Approved', 'Rejected', 'Withdrawn']
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    changedAt: {
      type: Date,
      default: Date.now
    },
    remarks: String
  }],
  
  // Documents
  documents: [{
    name: String,
    url: String,
    uploadedAt: Date
  }],
  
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
applicationSchema.index({ applicationNumber: 1 });
applicationSchema.index({ status: 1 });
applicationSchema.index({ classAppliedFor: 1 });
applicationSchema.index({ academicYearId: 1 });
applicationSchema.index({ applicationDate: 1 });
applicationSchema.index({ deletedAt: 1 });
// One application per enquiry (DB-level duplicate prevention)
applicationSchema.index(
  { enquiryId: 1 },
  { unique: true, partialFilterExpression: { enquiryId: { $type: 'objectId' } } }
);
applicationSchema.index({ admissionId: 1 });
applicationSchema.index({ firstName: 1, lastName: 1 });

module.exports = mongoose.model('Application', applicationSchema);
