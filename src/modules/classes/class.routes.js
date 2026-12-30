const express = require('express');
const { body, validationResult } = require('express-validator');
const Class = require('./class.model');
const { authenticate, authorize } = require('../../middleware/auth');

const router = express.Router();

// Get all classes
router.get('/', authenticate, async (req, res) => {
  try {
    const classes = await Class.find({ deletedAt: null }).sort({ displayOrder: 1 });
    res.json(classes);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch classes' });
  }
});

// Create class
router.post('/', authenticate, authorize('SuperAdmin', 'Principal'), [
  body('name').notEmpty().trim(),
  body('displayOrder').isInt({ min: 1 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, displayOrder } = req.body;

    const classObj = await Class.create({
      name,
      displayOrder
    });

    res.status(201).json({
      message: 'Class created successfully',
      class: classObj
    });
  } catch (error) {
    console.error('Create class error:', error);
    res.status(500).json({ error: 'Failed to create class' });
  }
});

// Get class by ID
router.get('/:id', authenticate, async (req, res) => {
  try {
    const classObj = await Class.findOne({ 
      _id: req.params.id, 
      deletedAt: null 
    });

    if (!classObj) {
      return res.status(404).json({ error: 'Class not found' });
    }

    res.json(classObj);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch class' });
  }
});

// Update class
router.put('/:id', authenticate, authorize('SuperAdmin', 'Principal'), async (req, res) => {
  try {
    const { name, displayOrder } = req.body;

    const classObj = await Class.findOne({ 
      _id: req.params.id, 
      deletedAt: null 
    });

    if (!classObj) {
      return res.status(404).json({ error: 'Class not found' });
    }

    if (name) classObj.name = name;
    if (displayOrder) classObj.displayOrder = displayOrder;

    await classObj.save();

    res.json({
      message: 'Class updated successfully',
      class: classObj
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update class' });
  }
});

// Delete class (soft delete)
router.delete('/:id', authenticate, authorize('SuperAdmin'), async (req, res) => {
  try {
    const classObj = await Class.findById(req.params.id);

    if (!classObj || classObj.deletedAt) {
      return res.status(404).json({ error: 'Class not found' });
    }

    classObj.deletedAt = new Date();
    await classObj.save();

    res.json({ message: 'Class deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete class' });
  }
});

module.exports = router;
