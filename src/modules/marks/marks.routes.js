const express = require('express');
const { body, validationResult } = require('express-validator');
const Marks = require('./marks.model');
const { authenticate, authorize } = require('../../middleware/auth');

const router = express.Router();

// Get all marks
router.get('/', authenticate, authorize('SuperAdmin', 'Principal', 'ExamCell', 'Teacher'), async (req, res) => {
  try {
    const { examId, studentId, subjectId, isFinalized } = req.query;
    const query = { deletedAt: null };
    
    if (examId) query.examId = examId;
    if (studentId) query.studentId = studentId;
    if (subjectId) query.subjectId = subjectId;
    if (isFinalized !== undefined) query.isFinalized = isFinalized === 'true';

    const marks = await Marks.find(query)
      .populate('studentId', 'studentId firstName lastName')
      .populate('examId')
      .populate('subjectId')
      .populate('enteredBy', 'firstName lastName')
      .populate('finalizedBy', 'firstName lastName')
      .sort({ createdAt: -1 });
    
    res.json(marks);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch marks' });
  }
});

// Enter marks
router.post('/', authenticate, authorize('SuperAdmin', 'Principal', 'ExamCell', 'Teacher'), [
  body('studentId').notEmpty(),
  body('examId').notEmpty(),
  body('subjectId').notEmpty(),
  body('totalMarks').isNumeric()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    // Check if marks already exist
    const existing = await Marks.findOne({
      studentId: req.body.studentId,
      examId: req.body.examId,
      subjectId: req.body.subjectId,
      deletedAt: null
    });

    if (existing) {
      return res.status(400).json({ error: 'Marks already entered for this student, exam, and subject' });
    }

    const marks = await Marks.create({
      ...req.body,
      enteredBy: req.user._id
    });

    const populatedMarks = await Marks.findById(marks._id)
      .populate('studentId', 'studentId firstName lastName')
      .populate('examId')
      .populate('subjectId')
      .populate('enteredBy', 'firstName lastName');

    res.status(201).json({
      message: 'Marks entered successfully',
      marks: populatedMarks
    });
  } catch (error) {
    console.error('Enter marks error:', error);
    res.status(500).json({ error: 'Failed to enter marks' });
  }
});

// Update marks (only if not finalized)
router.put('/:id', authenticate, authorize('SuperAdmin', 'Principal', 'ExamCell', 'Teacher'), async (req, res) => {
  try {
    const marks = await Marks.findOne({ _id: req.params.id, deletedAt: null });
    if (!marks) {
      return res.status(404).json({ error: 'Marks not found' });
    }

    if (marks.isFinalized) {
      return res.status(400).json({ error: 'Cannot edit finalized marks' });
    }

    const allowedFields = ['theoryMarks', 'practicalMarks', 'totalMarks', 'grade', 'result', 'remarks'];
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        marks[field] = req.body[field];
      }
    });

    await marks.save();

    const updatedMarks = await Marks.findById(marks._id)
      .populate('studentId', 'studentId firstName lastName')
      .populate('examId')
      .populate('subjectId');

    res.json({
      message: 'Marks updated successfully',
      marks: updatedMarks
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update marks' });
  }
});

// Finalize marks
router.post('/:id/finalize', authenticate, authorize('SuperAdmin', 'Principal', 'ExamCell'), async (req, res) => {
  try {
    const marks = await Marks.findOne({ _id: req.params.id, deletedAt: null });
    if (!marks) {
      return res.status(404).json({ error: 'Marks not found' });
    }

    if (marks.isFinalized) {
      return res.status(400).json({ error: 'Marks already finalized' });
    }

    marks.isFinalized = true;
    marks.finalizedBy = req.user._id;
    marks.finalizedAt = new Date();

    await marks.save();

    const finalizedMarks = await Marks.findById(marks._id)
      .populate('studentId', 'studentId firstName lastName')
      .populate('examId')
      .populate('subjectId')
      .populate('finalizedBy', 'firstName lastName');

    res.json({
      message: 'Marks finalized successfully',
      marks: finalizedMarks
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to finalize marks' });
  }
});

// Get marks by student
router.get('/student/:studentId', authenticate, async (req, res) => {
  try {
    const marks = await Marks.find({ 
      studentId: req.params.studentId,
      deletedAt: null 
    })
      .populate('examId')
      .populate('subjectId')
      .sort({ createdAt: -1 });

    res.json(marks);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch marks' });
  }
});

// Delete marks
router.delete('/:id', authenticate, authorize('SuperAdmin', 'Principal'), async (req, res) => {
  try {
    const marks = await Marks.findById(req.params.id);
    if (!marks || marks.deletedAt) {
      return res.status(404).json({ error: 'Marks not found' });
    }

    if (marks.isFinalized) {
      return res.status(400).json({ error: 'Cannot delete finalized marks' });
    }



    marks.deletedAt = new Date();
    await marks.save();

    
    res.json({ message: 'Marks deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete marks' });
  }
});

module.exports = router;
