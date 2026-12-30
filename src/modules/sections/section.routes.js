const express = require('express');
const { body, validationResult } = require('express-validator');
const Section = require('./section.model');
const { authenticate, authorize } = require('../../middleware/auth');

const router = express.Router();

// Get all sections (optionally filtered by classId)
router.get('/', authenticate, async (req, res) => {
  try {
    const query = { deletedAt: null };
    if (req.query.classId) query.classId = req.query.classId;

    const sections = await Section.find(query)
      .populate('classId')
      .sort({ name: 1 });
    
    res.json(sections);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch sections' });
  }
});

// Get sections by class ID
router.get('/class/:classId', authenticate, async (req, res) => {
  try {
    const sections = await Section.find({ 
      classId: req.params.classId,
      deletedAt: null 
    }).sort({ name: 1 });
    
    res.json(sections);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch sections' });
  }
});

// Create section
router.post('/', authenticate, authorize('SuperAdmin', 'Principal'), [
  body('name').notEmpty().trim(),
  body('classId').notEmpty(),
  body('capacity').isInt({ min: 1 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, classId, capacity } = req.body;

    const section = await Section.create({
      name,
      classId,
      capacity,
      currentEnrollment: 0
    });

    const populatedSection = await Section.findById(section._id)
      .populate('classId');

    res.status(201).json({
      message: 'Section created successfully',
      section: populatedSection
    });
  } catch (error) {
    console.error('Create section error:', error);
    res.status(500).json({ error: 'Failed to create section' });
  }
});

// Get section by ID
router.get('/:id', authenticate, async (req, res) => {
  try {
    const section = await Section.findOne({ 
      _id: req.params.id, 
      deletedAt: null 
    }).populate('classId');

    if (!section) {
      return res.status(404).json({ error: 'Section not found' });
    }

    res.json(section);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch section' });
  }
});

// Update section
router.put('/:id', authenticate, authorize('SuperAdmin', 'Principal'), async (req, res) => {
  try {
    const { name, capacity } = req.body;

    const section = await Section.findOne({ 
      _id: req.params.id, 
      deletedAt: null 
    });

    if (!section) {
      return res.status(404).json({ error: 'Section not found' });
    }

    if (name) section.name = name;
    if (capacity) section.capacity = capacity;

    await section.save();

    const updatedSection = await Section.findById(section._id)
      .populate('classId');

    res.json({
      message: 'Section updated successfully',
      section: updatedSection
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update section' });
  }
});

// Delete section (soft delete)
router.delete('/:id', authenticate, authorize('SuperAdmin', 'Principal'), async (req, res) => {
  try {
    const section = await Section.findById(req.params.id);

    if (!section || section.deletedAt) {
      return res.status(404).json({ error: 'Section not found' });
    }

    section.deletedAt = new Date();
    await section.save();

    res.json({ message: 'Section deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete section' });
  }
});

module.exports = router;
