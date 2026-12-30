const mongoose = require('mongoose');

const admissionSchema = new mongoose.Schema({
  admissionNumber: {
    type: String,
    required: true,
    unique: true
  },
  applicationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Application',
    required: true
  },
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student'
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
    ref: 'Section'
  },
  rollNumber: String,
  admissionDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  status: {
    type: String,
    enum: ['Pending', 'Confirmed', 'Cancelled'],
    default: 'Pending'
  },
  guardianIds: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Guardian'
  }],
  confirmedAt: Date,
  confirmedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  remarks: String,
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
admissionSchema.index({ admissionNumber: 1 });
// One admission per application (DB-level duplicate prevention)
admissionSchema.index(
  { applicationId: 1 },
  { unique: true, partialFilterExpression: { applicationId: { $type: 'objectId' } } }
);
admissionSchema.index({ studentId: 1 });
admissionSchema.index({ status: 1 });
admissionSchema.index({ classId: 1, sectionId: 1 });
admissionSchema.index({ academicYearId: 1 });
admissionSchema.index({ deletedAt: 1 });

module.exports = mongoose.model('Admission', admissionSchema);
