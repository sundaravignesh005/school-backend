const express = require('express');
const { body, query, validationResult } = require('express-validator');
const Attendance = require('./attendance.model');
const { authenticate, authorize } = require('../../middleware/auth');
const DateUtil = require('../../utils/date.util');

const router = express.Router();

// Mark attendance for multiple students
router.post('/', authenticate, authorize('SuperAdmin', 'Principal', 'Teacher'), [
  body('sectionId').notEmpty(),
  body('date').isISO8601(),
  body('students').isArray().notEmpty(),
  body('students.*.studentId').notEmpty(),
  body('students.*.status').isIn(['Present', 'Absent', 'Late', 'HalfDay', 'Leave'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { sectionId, date, students } = req.body;
    const attendanceDate = new Date(date);

    // Check if attendance already exists
    const existing = await Attendance.findOne({
      sectionId,
      date: attendanceDate,
      deletedAt: null
    });

    if (existing) {
      return res.status(400).json({ 
        error: `Attendance already marked for this section on ${date}` 
      });
    }

    // Create attendance records
    const records = students.map(student => ({
      studentId: student.studentId,
      sectionId,
      date: attendanceDate,
      status: student.status,
      remarks: student.remarks,
      markedBy: req.user._id
    }));

    const attendance = await Attendance.insertMany(records);

    res.status(201).json({
      message: 'Attendance marked successfully',
      count: attendance.length,
      attendance
    });
  } catch (error) {
    console.error('Mark attendance error:', error);
    res.status(500).json({ error: 'Failed to mark attendance' });
  }
});

// Update attendance
router.patch('/:id', authenticate, authorize('SuperAdmin', 'Principal', 'Teacher'), async (req, res) => {
  try {
    const { status, remarks } = req.body;
    
    const attendance = await Attendance.findOne({ _id: req.params.id, deletedAt: null });
    if (!attendance) {
      return res.status(404).json({ error: 'Attendance record not found' });
    }

    // Time-based restriction: Teachers can edit within 2 days
    const daysSince = DateUtil.daysBetween(new Date(), attendance.date);
    const userRole = req.user.roleId?.name || req.user.roleId;
    
    if (userRole === 'Teacher' && daysSince > 2) {
      return res.status(403).json({ error: 'Attendance can only be edited within 2 days' });
    }

    if (!['Principal', 'SuperAdmin'].includes(userRole) && daysSince > 2) {
      return res.status(403).json({ error: 'Insufficient permissions to edit old attendance' });
    }

    if (status) attendance.status = status;
    if (remarks !== undefined) attendance.remarks = remarks;

    await attendance.save();

    res.json({
      message: 'Attendance updated successfully',
      attendance
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update attendance' });
  }
});

// Get attendance by section and date
router.get('/section/:sectionId', authenticate, authorize('SuperAdmin', 'Principal', 'Teacher'), async (req, res) => {
  try {
    const { sectionId } = req.params;
    const { date } = req.query;

    if (!date) {
      return res.status(400).json({ error: 'Date parameter is required' });
    }

    const attendance = await Attendance.find({
      sectionId,
      date: new Date(date),
      deletedAt: null
    })
      .populate('studentId', 'studentId firstName lastName rollNumber')
      .populate('markedBy', 'firstName lastName')
      .sort({ studentId: 1 });

    res.json(attendance);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch attendance' });
  }
});

// Get attendance by student
router.get('/student/:studentId', authenticate, authorize('SuperAdmin', 'Principal', 'Teacher', 'Parent'), async (req, res) => {
  try {
    const { studentId } = req.params;
    const { startDate, endDate } = req.query;

    const query = { studentId, deletedAt: null };

    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    const attendance = await Attendance.find(query)
      .sort({ date: -1 })
      .populate('sectionId', 'name')
      .populate('markedBy', 'firstName lastName');

    res.json(attendance);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch attendance' });
  }
});

// Get student attendance summary
router.get('/student/:studentId/summary', authenticate, authorize('SuperAdmin', 'Principal', 'Teacher', 'Parent'), async (req, res) => {
  try {
    const { studentId } = req.params;
    const { startDate, endDate } = req.query;

    const query = { studentId, deletedAt: null };

    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    const records = await Attendance.find(query);

    const summary = {
      total: records.length,
      present: records.filter(r => r.status === 'Present').length,
      absent: records.filter(r => r.status === 'Absent').length,
      late: records.filter(r => r.status === 'Late').length,
      halfDay: records.filter(r => r.status === 'HalfDay').length,
      leave: records.filter(r => r.status === 'Leave').length,
      attendancePercentage: 0
    };

    summary.attendancePercentage = summary.total > 0
      ? Math.round((summary.present / summary.total) * 100)
      : 0;

    res.json(summary);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch attendance summary' });
  }
});

// Delete attendance
router.delete('/:id', authenticate, authorize('SuperAdmin', 'Principal'), async (req, res) => {
  try {
    const attendance = await Attendance.findOne({ _id: req.params.id, deletedAt: null });
    if (!attendance) {
      return res.status(404).json({ error: 'Attendance record not found' });
    }

    attendance.deletedAt = new Date();
    await attendance.save();

    res.json({ message: 'Attendance deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete attendance' });
  }
});

module.exports = router;
