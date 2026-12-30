const express = require('express');
const { body, validationResult } = require('express-validator');
const FeeStructure = require('./fee-structure.model');
const { authenticate, authorize } = require('../../middleware/auth');

const router = express.Router();

// Get all fee structures
router.get('/', authenticate, authorize('SuperAdmin', 'Principal', 'Accounts', 'FrontOffice'), async (req, res) => {
  try {
    const { classId, academicYearId, isActive } = req.query;
    const query = { deletedAt: null };
    
    if (classId) query.classId = classId;
    if (academicYearId) query.academicYearId = academicYearId;
    if (isActive !== undefined) query.isActive = isActive === 'true';

    const feeStructures = await FeeStructure.find(query)
      .populate('classId')
      .populate('academicYearId')
      .populate('createdBy', 'firstName lastName')
      .sort({ createdAt: -1 });
    
    res.json(feeStructures);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch fee structures' });
  }
});

// Create fee structure
router.post('/', authenticate, authorize('SuperAdmin', 'Principal', 'Accounts'), [
  body('name').notEmpty().trim(),
  body('classId').notEmpty(),
  body('academicYearId').notEmpty(),
  body('items').isArray().notEmpty(),
  body('totalAmount').isNumeric()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const feeStructure = await FeeStructure.create({
      ...req.body,
      createdBy: req.user._id
    });

    const populatedFeeStructure = await FeeStructure.findById(feeStructure._id)
      .populate('classId')
      .populate('academicYearId')
      .populate('createdBy', 'firstName lastName');

    res.status(201).json({
      message: 'Fee structure created successfully',
      feeStructure: populatedFeeStructure
    });
  } catch (error) {
    console.error('Create fee structure error:', error);
    res.status(500).json({ error: 'Failed to create fee structure' });
  }
});

// Get fee structure by ID
router.get('/:id', authenticate, authorize('SuperAdmin', 'Principal', 'Accounts', 'FrontOffice'), async (req, res) => {
  try {
    const feeStructure = await FeeStructure.findOne({ _id: req.params.id, deletedAt: null })
      .populate('classId')
      .populate('academicYearId')
      .populate('createdBy', 'firstName lastName');

    if (!feeStructure) {
      return res.status(404).json({ error: 'Fee structure not found' });
    }

    res.json(feeStructure);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch fee structure' });
  }
});

// Update fee structure
router.put('/:id', authenticate, authorize('SuperAdmin', 'Principal', 'Accounts'), async (req, res) => {
  try {
    const feeStructure = await FeeStructure.findOne({ _id: req.params.id, deletedAt: null });
    if (!feeStructure) {
      return res.status(404).json({ error: 'Fee structure not found' });
    }

    const allowedFields = ['name', 'items', 'totalAmount', 'dueDate', 'isActive'];
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        feeStructure[field] = req.body[field];
      }
    });

    await feeStructure.save();

    const updatedFeeStructure = await FeeStructure.findById(feeStructure._id)
      .populate('classId')
      .populate('academicYearId');

    res.json({
      message: 'Fee structure updated successfully',
      feeStructure: updatedFeeStructure
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update fee structure' });
  }
});

// Delete fee structure
router.delete('/:id', authenticate, authorize('SuperAdmin'), async (req, res) => {
  try {
    const feeStructure = await FeeStructure.findById(req.params.id);
    if (!feeStructure || feeStructure.deletedAt) {
      return res.status(404).json({ error: 'Fee structure not found' });
    }

    feeStructure.deletedAt = new Date();
    await feeStructure.save();

    res.json({ message: 'Fee structure deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete fee structure' });
  }
});

module.exports = router;
