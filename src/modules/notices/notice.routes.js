const express = require('express');
const { body, validationResult } = require('express-validator');
const Notice = require('./notice.model');
const { authenticate, authorize } = require('../../middleware/auth');
const { notifyRoles, ROLE_GROUPS } = require('../notifications/notification.service');

const router = express.Router();

// Get all notices
router.get('/', authenticate, async (req, res) => {
  try {
    const { category, targetAudience, isActive } = req.query;
    const query = { deletedAt: null };
    
    if (category) query.category = category;
    if (targetAudience) query.targetAudience = targetAudience;
    if (isActive !== undefined) query.isActive = isActive === 'true';

    // Filter by current date (not expired)
    if (isActive === 'true') {
      query.$or = [
        { expiryDate: null },
        { expiryDate: { $gte: new Date() } }
      ];
    }

    const notices = await Notice.find(query)
      .populate('targetClasses')
      .populate('createdBy', 'firstName lastName')
      .sort({ publishDate: -1 });
    
    res.json(notices);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch notices' });
  }
});

// Create notice
router.post('/', authenticate, authorize('SuperAdmin', 'Principal', 'Teacher'), [
  body('title').notEmpty().trim(),
  body('content').notEmpty(),
  body('category').isIn(['General', 'Academic', 'Event', 'Holiday', 'Exam', 'Fee', 'Urgent']),
  body('targetAudience').isIn(['All', 'Students', 'Parents', 'Teachers', 'Staff']),
  body('publishDate').isISO8601()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const notice = await Notice.create({
      ...req.body,
      createdBy: req.user._id
    });

    const populatedNotice = await Notice.findById(notice._id)
      .populate('targetClasses')
      .populate('createdBy', 'firstName lastName');

    // Notify the targeted audience (fire-and-forget)
    const audienceRoles = {
      All: ROLE_GROUPS.ALL,
      Staff: ROLE_GROUPS.STAFF,
      Teachers: ['Teacher'],
      Parents: ['Parent'],
      Students: ['Student'],
    }[notice.targetAudience] || ROLE_GROUPS.STAFF;

    notifyRoles(audienceRoles, {
      type: 'Notice',
      title: `New Notice: ${notice.title}`,
      message: notice.content ? String(notice.content).slice(0, 140) : undefined,
      link: '/notices',
      excludeUserId: req.user._id
    });

    res.status(201).json({
      message: 'Notice created successfully',
      notice: populatedNotice
    });
  } catch (error) {
    console.error('Create notice error:', error);
    res.status(500).json({ error: 'Failed to create notice' });
  }
});

// Get notice by ID
router.get('/:id', authenticate, async (req, res) => {
  try {
    const notice = await Notice.findOne({ _id: req.params.id, deletedAt: null })
      .populate('targetClasses')
      .populate('createdBy', 'firstName lastName');

    if (!notice) {
      return res.status(404).json({ error: 'Notice not found' });
    }

    res.json(notice);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch notice' });
  }
});

// Update notice
router.put('/:id', authenticate, authorize('SuperAdmin', 'Principal', 'Teacher'), async (req, res) => {
  try {
    const notice = await Notice.findOne({ _id: req.params.id, deletedAt: null });
    if (!notice) {
      return res.status(404).json({ error: 'Notice not found' });
    }

    const allowedFields = ['title', 'content', 'category', 'targetAudience', 'targetClasses', 'expiryDate', 'isActive', 'attachments'];
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        notice[field] = req.body[field];
      }
    });

    await notice.save();

    const updatedNotice = await Notice.findById(notice._id)
      .populate('targetClasses')
      .populate('createdBy', 'firstName lastName');

    res.json({
      message: 'Notice updated successfully',
      notice: updatedNotice
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update notice' });
  }
});

// Delete notice
router.delete('/:id', authenticate, authorize('SuperAdmin', 'Principal'), async (req, res) => {
  try {
    const notice = await Notice.findById(req.params.id);
    if (!notice || notice.deletedAt) {
      return res.status(404).json({ error: 'Notice not found' });
    }

    notice.deletedAt = new Date();
    await notice.save();

    res.json({ message: 'Notice deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete notice' });
  }
});

module.exports = router;
