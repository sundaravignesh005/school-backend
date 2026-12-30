const express = require('express');
const { body, validationResult } = require('express-validator');
const Payment = require('./payment.model');
const Receipt = require('./receipt.model');
const { authenticate, authorize } = require('../../middleware/auth');
const IdGeneratorUtil = require('../../utils/id-generator.util');

const router = express.Router();

// Get all payments
router.get('/', authenticate, authorize('SuperAdmin', 'Principal', 'Accounts'), async (req, res) => {
  try {
    const { studentId, status } = req.query;
    const query = { deletedAt: null };
    
    if (studentId) query.studentId = studentId;
    if (status) query.status = status;

    const payments = await Payment.find(query)
      .populate('studentId', 'studentId firstName lastName')
      .populate('feeStructureId')
      .populate('collectedBy', 'firstName lastName')
      .sort({ paymentDate: -1 });
    
    res.json(payments);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch payments' });
  }
});

// Create payment & generate receipt
router.post('/', authenticate, authorize('SuperAdmin', 'Principal', 'Accounts'), [
  body('studentId').notEmpty(),
  body('feeStructureId').notEmpty(),
  body('amount').isNumeric(),
  body('paymentMode').isIn(['Cash', 'Card', 'UPI', 'Cheque', 'Online', 'BankTransfer'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    // Create payment
    const payment = await Payment.create({
      ...req.body,
      collectedBy: req.user._id,
      status: 'Completed'
    });

    // Generate receipt
    const receiptNumber = await IdGeneratorUtil.generateReceiptNumber();
    const receipt = await Receipt.create({
      receiptNumber,
      studentId: payment.studentId,
      paymentId: payment._id,
      amount: payment.amount,
      paymentMode: payment.paymentMode,
      receiptDate: new Date(),
      academicYearId: req.body.academicYearId,
      issuedBy: req.user._id
    });

    const populatedPayment = await Payment.findById(payment._id)
      .populate('studentId', 'studentId firstName lastName')
      .populate('feeStructureId')
      .populate('collectedBy', 'firstName lastName');

    const populatedReceipt = await Receipt.findById(receipt._id)
      .populate('studentId', 'studentId firstName lastName')
      .populate('academicYearId')
      .populate('issuedBy', 'firstName lastName');

    res.status(201).json({
      message: 'Payment collected successfully',
      payment: populatedPayment,
      receipt: populatedReceipt
    });
  } catch (error) {
    console.error('Create payment error:', error);
    res.status(500).json({ error: 'Failed to process payment' });
  }
});

// Get payment by ID
router.get('/:id', authenticate, authorize('SuperAdmin', 'Principal', 'Accounts'), async (req, res) => {
  try {
    const payment = await Payment.findOne({ _id: req.params.id, deletedAt: null })
      .populate('studentId', 'studentId firstName lastName')
      .populate('feeStructureId')
      .populate('collectedBy', 'firstName lastName');

    if (!payment) {
      return res.status(404).json({ error: 'Payment not found' });
    }

    res.json(payment);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch payment' });
  }
});

// Get payments by student
router.get('/student/:studentId', authenticate, async (req, res) => {
  try {
    const payments = await Payment.find({ 
      studentId: req.params.studentId,
      deletedAt: null 
    })
      .populate('feeStructureId')
      .populate('collectedBy', 'firstName lastName')
      .sort({ paymentDate: -1 });

    res.json(payments);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch payments' });
  }
});

module.exports = router;
