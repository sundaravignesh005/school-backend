const mongoose = require('mongoose');

const guardianSchema = new mongoose.Schema({
  firstName: {
    type: String,
    required: true
  },
  lastName: {
    type: String,
    required: true
  },
  relationship: {
    type: String,
    required: true,
    enum: ['Father', 'Mother', 'Guardian', 'Other']
  },
  phone: {
    type: String,
    required: true
  },
  email: String,
  occupation: String,
  annualIncome: Number,
  aadharNumber: String,
  
  // Address
  addressLine1: String,
  addressLine2: String,
  city: String,
  state: String,
  pincode: String,
  
  // Portal Access
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  deletedAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

// Indexes
guardianSchema.index({ phone: 1 });
guardianSchema.index({ email: 1 });
guardianSchema.index({ deletedAt: 1 });

module.exports = mongoose.model('Guardian', guardianSchema);
