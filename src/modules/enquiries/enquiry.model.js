const mongoose = require('mongoose');

const enquirySchema = new mongoose.Schema({
  enquiryNumber: {
    type: String,
    required: true,
    unique: true
  },
  studentName: {
    type: String,
    required: true
  },
  dateOfBirth: Date,
  gender: {
    type: String,
    enum: ['Male', 'Female', 'Other']
  },
  classInterestedIn: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Class'
  },
  
  // Parent/Guardian details
  parentName: {
    type: String,
    required: true
  },
  parentPhone: {
    type: String,
    required: true
  },
  parentEmail: String,
  
  // Address (optional for enquiry)
  city: String,
  state: String,
  
  // Enquiry details
  enquiryDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  source: {
    type: String,
    enum: ['Walk-in', 'Phone', 'Email', 'Website', 'Reference', 'Advertisement'],
    default: 'Walk-in'
  },
  status: {
    type: String,
    enum: ['New', 'Contacted', 'FollowUp', 'Interested', 'NotInterested', 'Converted', 'Closed'],
    default: 'New'
  },
  priority: {
    type: String,
    enum: ['Low', 'Medium', 'High'],
    default: 'Medium'
  },
  
  // Follow-up
  nextFollowUpDate: Date,
  remarks: String,
  
  // Conversion
  applicationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Application'
  },
  convertedAt: Date,
  
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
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
enquirySchema.index({ enquiryNumber: 1 });
enquirySchema.index({ status: 1 });
enquirySchema.index({ priority: 1 });
enquirySchema.index({ enquiryDate: 1 });
enquirySchema.index({ nextFollowUpDate: 1 });
enquirySchema.index({ parentPhone: 1 });
enquirySchema.index({ deletedAt: 1 });

module.exports = mongoose.model('Enquiry', enquirySchema);
