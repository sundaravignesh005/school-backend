const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  type: {
    type: String,
    enum: ['Notice', 'Admission', 'Application', 'Enquiry', 'Payment', 'General'],
    default: 'General'
  },
  title: {
    type: String,
    required: true
  },
  message: String,
  // Frontend route the notification should navigate to on click
  link: String,
  isRead: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

notificationSchema.index({ userId: 1, isRead: 1 });
notificationSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
