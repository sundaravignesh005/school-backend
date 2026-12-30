const express = require('express');
const { body, validationResult } = require('express-validator');
const Exam = require('./exam.model');
const { authenticate, authorize } = require('../../middleware/auth');

const router = express.Router();

// Get all exams
router.get('/', authenticate, async (req, res) => {
  try {
    const { academicYearId, examType, isActive } = req.query;
    const query = { deletedAt: null };
    
    if (academicYearId) query.academicYearId = academicYearId;
    if (examType) query.examType = examType;
    if (isActive !== undefined) query.isActive = isActive === 'true';

    const exams = await Exam.find(query)
      .populate('academicYearId')
      .populate('classIds')
      .populate('createdBy', 'firstName lastName')
      .sort({ startDate: -1 });
    
    res.json(exams);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch exams' });
  }
});

// Create exam
router.post('/', authenticate, authorize('SuperAdmin', 'Principal', 'ExamCell'), [
  body('name').notEmpty().trim(),
  body('code').notEmpty().trim(),
  body('examType').isIn(['Term', 'UnitTest', 'Quarterly', 'HalfYearly', 'Annual', 'Model']),
  body('academicYearId').notEmpty(),
  body('startDate').isISO8601(),
  body('endDate').isISO8601()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const exam = await Exam.create({
      ...req.body,
      createdBy: req.user._id
    });

    const populatedExam = await Exam.findById(exam._id)
      .populate('academicYearId')
      .populate('classIds')
      .populate('createdBy', 'firstName lastName');

    res.status(201).json({
      message: 'Exam created successfully',
      exam: populatedExam
    });
  } catch (error) {
    console.error('Create exam error:', error);
    res.status(500).json({ error: 'Failed to create exam' });
  }
});

// Get exam by ID
router.get('/:id', authenticate, async (req, res) => {
  try {
    const exam = await Exam.findOne({ _id: req.params.id, deletedAt: null })
      .populate('academicYearId')
      .populate('classIds')
      .populate('createdBy', 'firstName lastName');

    if (!exam) {
      return res.status(404).json({ error: 'Exam not found' });
    }

    res.json(exam);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch exam' });
  }
});

// Update exam
router.put('/:id', authenticate, authorize('SuperAdmin', 'Principal', 'ExamCell'), async (req, res) => {
  try {
    const exam = await Exam.findOne({ _id: req.params.id, deletedAt: null });
    if (!exam) {
      return res.status(404).json({ error: 'Exam not found' });
    }

    const allowedFields = ['name', 'code', 'examType', 'classIds', 'startDate', 'endDate', 'isActive'];
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        exam[field] = req.body[field];
      }
    });

    await exam.save();

    const updatedExam = await Exam.findById(exam._id)
      .populate('academicYearId')
      .populate('classIds');

    res.json({
      message: 'Exam updated successfully',
      exam: updatedExam
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update exam' });
  }
});

// Delete exam
router.delete('/:id', authenticate, authorize('SuperAdmin', 'Principal'), async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id);
    if (!exam || exam.deletedAt) {
      return res.status(404).json({ error: 'Exam not found' });
    }

    exam.deletedAt = new Date();
    await exam.save();

    res.json({ message: 'Exam deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete exam' });
  }
});

module.exports = router;
