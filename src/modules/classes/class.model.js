const mongoose = require('mongoose');

const classSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  displayOrder: {
    type: Number,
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
classSchema.index({ name: 1 });
classSchema.index({ displayOrder: 1 });
classSchema.index({ deletedAt: 1 });

module.exports = mongoose.model('Class', classSchema);
