const express = require('express');
const { body, validationResult } = require('express-validator');
const Guardian = require('./guardian.model');
const StudentGuardian = require('./student-guardian.model');
const { authenticate, authorize } = require('../../middleware/auth');

const router = express.Router();

// Get all guardians
router.get('/', authenticate, authorize('SuperAdmin', 'Principal', 'FrontOffice'), async (req, res) => {
  try {
    const guardians = await Guardian.find({ deletedAt: null })
      .populate('userId', 'email isActive')
      .sort({ createdAt: -1 });
    
    res.json(guardians);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch guardians' });
  }
});

// Create guardian
router.post('/', authenticate, authorize('SuperAdmin', 'Principal', 'FrontOffice'), [
  body('firstName').notEmpty().trim(),
  body('lastName').notEmpty().trim(),
  body('relationship').isIn(['Father', 'Mother', 'Guardian', 'Other']),
  body('phone').notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const guardian = await Guardian.create(req.body);

    res.status(201).json({
      message: 'Guardian created successfully',
      guardian
    });
  } catch (error) {
    console.error('Create guardian error:', error);
    res.status(500).json({ error: 'Failed to create guardian' });
  }
});

// Link guardian to student
router.post('/link', authenticate, authorize('SuperAdmin', 'Principal', 'FrontOffice'), [
  body('studentId').notEmpty(),
  body('guardianId').notEmpty()
], async (req, res) => {
  try {
    const { studentId, guardianId, isPrimary } = req.body;

    const link = await StudentGuardian.create({
      studentId,
      guardianId,
      isPrimary: isPrimary || false
    });

    res.status(201).json({
      message: 'Guardian linked to student successfully',
      link
    });
  } catch (error) {
    console.error('Link guardian error:', error);
    res.status(500).json({ error: 'Failed to link guardian' });
  }
});

// Get guardians by student ID
router.get('/student/:studentId', authenticate, async (req, res) => {
  try {
    const links = await StudentGuardian.find({ studentId: req.params.studentId })
      .populate('guardianId');
    
    const guardians = links.map(link => ({
      ...link.guardianId.toObject(),
      isPrimary: link.isPrimary
    }));

    res.json(guardians);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch guardians' });
  }
});

module.exports = router;
