const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema({
  studentId: {
    type: String,
    required: true,
    unique: true
  },
  applicationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Application'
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
    required: true,
    enum: ['Male', 'Female', 'Other']
  },
  bloodGroup: {
    type: String
  },
  placeOfBirth: String,
  motherTongue: String,
  religion: String,
  caste: String,
  nationality: String,
  aadharNumber: String,
  
  // Enrollment Details
  admissionDate: {
    type: Date,
    required: true
  },
  academicYearId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AcademicYear',
    required: true
  },
  classId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Class',
    required: true
  },
  sectionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Section',
    required: true
  },
  rollNumber: String,
  status: {
    type: String,
    enum: ['Active', 'Left', 'Graduated', 'Suspended'],
    default: 'Active'
  },
  
  // Address
  addressLine1: {
    type: String,
    required: true
  },
  addressLine2: String,
  city: String,
  state: String,
  pincode: String,
  
  // Contact
  phone: {
    type: String,
    required: true
  },
  email: String,
  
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
studentSchema.index({ studentId: 1 });
studentSchema.index({ status: 1 });
studentSchema.index({ classId: 1, sectionId: 1 });
studentSchema.index({ academicYearId: 1 });
studentSchema.index({ phone: 1 });
studentSchema.index({ deletedAt: 1 });
studentSchema.index({ firstName: 1, lastName: 1 });

module.exports = mongoose.model('Student', studentSchema);
