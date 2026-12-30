const express = require('express');
const { body, validationResult } = require('express-validator');
const Homework = require('./homework.model');
const { authenticate, authorize } = require('../../middleware/auth');

const router = express.Router();

// Get all homework
router.get('/', authenticate, async (req, res) => {
  try {
    const { sectionId, subjectId } = req.query;
    const query = { deletedAt: null };
    if (sectionId) query.sectionId = sectionId;
    if (subjectId) query.subjectId = subjectId;

    const homework = await Homework.find(query)
      .populate('sectionId')
      .populate('subjectId')
      .populate('createdBy', 'firstName lastName')
      .sort({ dueDate: -1 });
    
    res.json(homework);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch homework' });
  }
});

// Create homework
router.post('/', authenticate, authorize('SuperAdmin', 'Principal', 'Teacher'), [
  body('title').notEmpty().trim(),
  body('description').notEmpty(),
  body('sectionId').notEmpty(),
  body('subjectId').notEmpty(),
  body('assignedDate').isISO8601(),
  body('dueDate').isISO8601()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const homework = await Homework.create({
      ...req.body,
      createdBy: req.user._id
    });

    const populatedHomework = await Homework.findById(homework._id)
      .populate('sectionId')
      .populate('subjectId')
      .populate('createdBy', 'firstName lastName');

    res.status(201).json({
      message: 'Homework assigned successfully',
      homework: populatedHomework
    });
  } catch (error) {
    console.error('Create homework error:', error);
    res.status(500).json({ error: 'Failed to create homework' });
  }
});

// Get homework by ID
router.get('/:id', authenticate, async (req, res) => {
  try {
    const homework = await Homework.findOne({ _id: req.params.id, deletedAt: null })
      .populate('sectionId')
      .populate('subjectId')
      .populate('createdBy', 'firstName lastName');

    if (!homework) {
      return res.status(404).json({ error: 'Homework not found' });
    }

    res.json(homework);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch homework' });
  }
});

// Update homework
router.put('/:id', authenticate, authorize('SuperAdmin', 'Principal', 'Teacher'), async (req, res) => {
  try {
    const homework = await Homework.findOne({ _id: req.params.id, deletedAt: null });
    if (!homework) {
      return res.status(404).json({ error: 'Homework not found' });
    }

    const allowedFields = ['title', 'description', 'dueDate', 'attachments'];
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        homework[field] = req.body[field];
      }
    });

    await homework.save();

    const updatedHomework = await Homework.findById(homework._id)
      .populate('sectionId')
      .populate('subjectId')
      .populate('createdBy', 'firstName lastName');

    res.json({
      message: 'Homework updated successfully',
      homework: updatedHomework
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update homework' });
  }
});

// Delete homework
router.delete('/:id', authenticate, authorize('SuperAdmin', 'Principal', 'Teacher'), async (req, res) => {
  try {
    const homework = await Homework.findById(req.params.id);
    if (!homework || homework.deletedAt) {
      return res.status(404).json({ error: 'Homework not found' });
    }

    homework.deletedAt = new Date();
    await homework.save();

    res.json({ message: 'Homework deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete homework' });
  }
});

module.exports = router;
