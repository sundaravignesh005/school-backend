const express = require('express');
const { body, validationResult } = require('express-validator');
const AcademicYear = require('./academic-year.model');
const { authenticate, authorize } = require('../../middleware/auth');

const router = express.Router();

// Get all academic years
router.get('/', authenticate, authorize('SuperAdmin', 'Principal', 'Teacher', 'FrontOffice', 'Accounts', 'ExamCell'), async (req, res) => {
  try {
    const years = await AcademicYear.find({ deletedAt: null }).sort({ startDate: -1 });
    res.json(years);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch academic years' });
  }
});

// Get current academic year
router.get('/current', authenticate, authorize('SuperAdmin', 'Principal', 'Teacher', 'FrontOffice', 'Accounts', 'ExamCell'), async (req, res) => {
  try {
    const year = await AcademicYear.findOne({ isCurrent: true, deletedAt: null });
    if (!year) {
      return res.status(404).json({ error: 'No current academic year set' });
    }
    res.json(year);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch current academic year' });
  }
});

// Get academic year by ID
router.get('/:id', authenticate, authorize('SuperAdmin', 'Principal', 'Teacher', 'FrontOffice', 'Accounts', 'ExamCell'), async (req, res) => {
  try {
    const year = await AcademicYear.findOne({ _id: req.params.id, deletedAt: null });
    if (!year) {
      return res.status(404).json({ error: 'Academic year not found' });
    }
    res.json(year);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch academic year' });
  }
});

// Create academic year
router.post('/', authenticate, authorize('SuperAdmin'), [
  body('name').notEmpty().trim(),
  body('startDate').isISO8601(),
  body('endDate').isISO8601()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, startDate, endDate, isCurrent } = req.body;
    
    const start = new Date(startDate);
    const end = new Date(endDate);

    // Validate dates
    if (end <= start) {
      return res.status(400).json({ error: 'End date must be after start date' });
    }

    // Check if name already exists
    const existing = await AcademicYear.findOne({ name, deletedAt: null });
    if (existing) {
      return res.status(400).json({ error: `Academic year ${name} already exists` });
    }

    // If setting as current, unset other current years
    if (isCurrent) {
      await AcademicYear.updateMany({ isCurrent: true }, { isCurrent: false });
    }

    const year = await AcademicYear.create({
      name,
      startDate: start,
      endDate: end,
      isCurrent: isCurrent || false
    });

    res.status(201).json({
      message: 'Academic year created successfully',
      academicYear: year
    });
  } catch (error) {
    console.error('Create academic year error:', error);
    res.status(500).json({ error: 'Failed to create academic year' });
  }
});

// Update academic year
router.patch('/:id', authenticate, authorize('SuperAdmin'), async (req, res) => {
  try {
    const { name, startDate, endDate, isCurrent } = req.body;
    
    const year = await AcademicYear.findOne({ _id: req.params.id, deletedAt: null });
    if (!year) {
      return res.status(404).json({ error: 'Academic year not found' });
    }

    // If setting as current, unset all others
    if (isCurrent) {
      await AcademicYear.updateMany(
        { _id: { $ne: req.params.id }, isCurrent: true },
        { isCurrent: false }
      );
    }

    // Apply updates
    if (name) year.name = name;
    if (startDate) year.startDate = new Date(startDate);
    if (endDate) year.endDate = new Date(endDate);
    if (isCurrent !== undefined) year.isCurrent = isCurrent;

    // Validate dates
    if (year.endDate <= year.startDate) {
      return res.status(400).json({ error: 'End date must be after start date' });
    }

    await year.save();

    res.json({
      message: 'Academic year updated successfully',
      academicYear: year
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update academic year' });
  }
});

// Delete academic year (soft delete)
router.delete('/:id', authenticate, authorize('SuperAdmin'), async (req, res) => {
  try {
    const year = await AcademicYear.findOne({ _id: req.params.id, deletedAt: null });
    if (!year) {
      return res.status(404).json({ error: 'Academic year not found' });
    }

    // Cannot delete current academic year
    if (year.isCurrent) {
      return res.status(400).json({ error: 'Cannot delete current academic year' });
    }

    year.deletedAt = new Date();
    await year.save();

    res.json({ message: 'Academic year deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete academic year' });
  }
});

// Set as current academic year
router.post('/:id/set-current', authenticate, authorize('SuperAdmin'), async (req, res) => {
  try {
    const year = await AcademicYear.findOne({ _id: req.params.id, deletedAt: null });
    if (!year) {
      return res.status(404).json({ error: 'Academic year not found' });
    }

    // Unset all current years
    await AcademicYear.updateMany(
      { _id: { $ne: req.params.id }, isCurrent: true },
      { isCurrent: false }
    );

    year.isCurrent = true;
    await year.save();

    res.json({
      message: 'Academic year set as current',
      academicYear: year
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to set current academic year' });
  }
});

module.exports = router;
