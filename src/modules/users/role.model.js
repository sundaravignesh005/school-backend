const mongoose = require('mongoose');

const roleSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true
  },
  permissions: {
    type: [String],
    default: []
  },
  description: String
}, {
  timestamps: true
});

// Role constants
const ROLES = {
  SUPER_ADMIN: 'SuperAdmin',
  PRINCIPAL: 'Principal',
  TEACHER: 'Teacher',
  FRONT_OFFICE: 'FrontOffice',
  ACCOUNTS: 'Accounts',
  EXAM_CELL: 'ExamCell',
  PARENT: 'Parent',
  STUDENT: 'Student',
};

module.exports = mongoose.model('Role', roleSchema);
module.exports.ROLES = ROLES;
