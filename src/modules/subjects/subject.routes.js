const express = require('express');
const { body, validationResult } = require('express-validator');
const Subject = require('./subject.model');
const { authenticate, authorize } = require('../../middleware/auth');

const router = express.Router();

// Get all subjects
router.get('/', authenticate, async (req, res) => {
  try {
    const { classId } = req.query;
    const query = { deletedAt: null };
    if (classId) query.classId = classId;

    const subjects = await Subject.find(query)
      .populate('classId')
      .populate('createdBy', 'firstName lastName')
      .sort({ name: 1 });
    
    res.json(subjects);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch subjects' });
  }
});

// Create subject
router.post('/', authenticate, authorize('SuperAdmin', 'Principal'), [
  body('name').notEmpty().trim(),
  body('code').notEmpty().trim(),
  body('classId').notEmpty(),
  body('type').isIn(['Theory', 'Practical', 'Both']),
  body('maxMarks').isInt({ min: 1 }),
  body('passingMarks').isInt({ min: 1 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const subject = await Subject.create({
      ...req.body,
      createdBy: req.user._id
    });

    const populatedSubject = await Subject.findById(subject._id)
      .populate('classId')
      .populate('createdBy', 'firstName lastName');

    res.status(201).json({
      message: 'Subject created successfully',
      subject: populatedSubject
    });
  } catch (error) {
    console.error('Create subject error:', error);
    res.status(500).json({ error: 'Failed to create subject' });
  }
});

// Get subject by ID
router.get('/:id', authenticate, async (req, res) => {
  try {
    const subject = await Subject.findOne({ _id: req.params.id, deletedAt: null })
      .populate('classId')
      .populate('createdBy', 'firstName lastName');

    if (!subject) {
      return res.status(404).json({ error: 'Subject not found' });
    }

    res.json(subject);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch subject' });
  }
});

// Update subject
router.put('/:id', authenticate, authorize('SuperAdmin', 'Principal'), async (req, res) => {
  try {
    const subject = await Subject.findOne({ _id: req.params.id, deletedAt: null });
    if (!subject) {
      return res.status(404).json({ error: 'Subject not found' });
    }

    const allowedFields = ['name', 'code', 'type', 'maxMarks', 'passingMarks', 'isOptional'];
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        subject[field] = req.body[field];
      }
    });

    await subject.save();

    const updatedSubject = await Subject.findById(subject._id)
      .populate('classId')
      .populate('createdBy', 'firstName lastName');

    res.json({
      message: 'Subject updated successfully',
      subject: updatedSubject
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update subject' });
  }
});

// Delete subject
router.delete('/:id', authenticate, authorize('SuperAdmin'), async (req, res) => {
  try {
    const subject = await Subject.findById(req.params.id);
    if (!subject || subject.deletedAt) {
      return res.status(404).json({ error: 'Subject not found' });
    }

    subject.deletedAt = new Date();
    await subject.save();

    res.json({ message: 'Subject deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete subject' });
  }
});

module.exports = router;
