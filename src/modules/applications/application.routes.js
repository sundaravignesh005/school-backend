const express = require('express');
const { body, validationResult } = require('express-validator');
const Application = require('./application.model');
const { authenticate, authorize } = require('../../middleware/auth');
const { notifyRoles, ROLE_GROUPS } = require('../notifications/notification.service');

const router = express.Router();

const populateRefs = (query) => query
  .populate('classAppliedFor')
  .populate('academicYearId')
  .populate('enquiryId', 'enquiryNumber studentName parentName')
  .populate('admissionId', 'admissionNumber status')
  .populate('reviewedBy', 'firstName lastName')
  .populate('createdBy', 'firstName lastName');

// Get all applications
// Backward compatible: returns a plain array unless `page`/`limit`/`search`
// query params are supplied, in which case returns { data, total, page, limit }.
router.get('/', authenticate, authorize('SuperAdmin', 'Principal', 'FrontOffice'), async (req, res) => {
  try {
    const { status, classAppliedFor, search, page, limit } = req.query;
    const query = { deletedAt: null };

    if (status) query.status = status;
    if (classAppliedFor) query.classAppliedFor = classAppliedFor;
    if (search) {
      query.$or = [
        { applicationNumber: { $regex: search, $options: 'i' } },
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { fatherPhone: { $regex: search, $options: 'i' } },
        { motherPhone: { $regex: search, $options: 'i' } }
      ];
    }

    const wantsPagination = page !== undefined || limit !== undefined || search !== undefined;

    if (wantsPagination) {
      const pageNum = Math.max(1, parseInt(page, 10) || 1);
      const pageSize = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

      const [data, total] = await Promise.all([
        populateRefs(Application.find(query))
          .sort({ applicationDate: -1 })
          .skip((pageNum - 1) * pageSize)
          .limit(pageSize),
        Application.countDocuments(query)
      ]);

      return res.json({ data, total, page: pageNum, limit: pageSize });
    }

    const applications = await populateRefs(Application.find(query))
      .sort({ applicationDate: -1 });

    res.json(applications);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch applications' });
  }
});

// Create application
router.post('/', authenticate, authorize('SuperAdmin', 'Principal', 'FrontOffice'), [
  body('firstName').notEmpty().trim(),
  body('lastName').notEmpty().trim(),
  body('dateOfBirth').isISO8601(),
  body('gender').isIn(['Male', 'Female', 'Other']),
  body('classAppliedFor').notEmpty(),
  body('academicYearId').notEmpty(),
  body('addressLine1').notEmpty(),
  body('city').notEmpty(),
  body('state').notEmpty(),
  body('pincode').notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    // Prevent duplicate application for the same enquiry
    if (req.body.enquiryId) {
      const existing = await Application.findOne({
        enquiryId: req.body.enquiryId,
        deletedAt: null
      });
      if (existing) {
        return res.status(409).json({
          error: 'An application already exists for this enquiry',
          applicationId: existing._id,
          applicationNumber: existing.applicationNumber
        });
      }
    }

    // Generate application number
    const year = new Date().getFullYear();
    const count = await Application.countDocuments();
    const applicationNumber = `APP-${year}-${String(count + 1).padStart(5, '0')}`;

    const application = await Application.create({
      ...req.body,
      applicationNumber,
      statusHistory: [{
        status: 'Submitted',
        changedBy: req.user._id,
        remarks: req.body.enquiryId ? 'Converted from enquiry' : 'Application submitted'
      }],
      createdBy: req.user._id
    });

    const populatedApplication = await populateRefs(Application.findById(application._id));

    res.status(201).json({
      message: 'Application submitted successfully',
      application: populatedApplication
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: 'Duplicate record', field: error.keyPattern });
    }
    console.error('Create application error:', error);
    res.status(500).json({ error: 'Failed to create application' });
  }
});

// Get application by ID
router.get('/:id', authenticate, authorize('SuperAdmin', 'Principal', 'FrontOffice'), async (req, res) => {
  try {
    const application = await populateRefs(Application.findOne({ _id: req.params.id, deletedAt: null }));

    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }

    res.json(application);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch application' });
  }
});

// Update application
router.put('/:id', authenticate, authorize('SuperAdmin', 'Principal', 'FrontOffice'), async (req, res) => {
  try {
    const application = await Application.findOne({ _id: req.params.id, deletedAt: null });
    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }

    const allowedFields = [
      'firstName', 'lastName', 'dateOfBirth', 'gender',
      'fatherName', 'fatherPhone', 'fatherEmail', 'fatherOccupation',
      'motherName', 'motherPhone', 'motherEmail', 'motherOccupation',
      'addressLine1', 'addressLine2', 'city', 'state', 'pincode',
      'remarks', 'documents'
    ];
    
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        application[field] = req.body[field];
      }
    });

    await application.save();

    const updatedApplication = await Application.findById(application._id)
      .populate('classAppliedFor')
      .populate('academicYearId');

    res.json({
      message: 'Application updated successfully',
      application: updatedApplication
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update application' });
  }
});

// Approve/Reject application
router.post('/:id/review', authenticate, authorize('SuperAdmin', 'Principal'), [
  body('status').isIn(['Approved', 'Rejected']),
  body('remarks').optional()
], async (req, res) => {
  try {
    const { status, remarks } = req.body;
    
    const application = await Application.findOne({ _id: req.params.id, deletedAt: null });
    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }

    application.status = status;
    application.remarks = remarks;
    application.reviewedBy = req.user._id;
    application.reviewedAt = new Date();
    application.statusHistory.push({
      status,
      changedBy: req.user._id,
      remarks: remarks || null
    });

    await application.save();

    const updatedApplication = await populateRefs(Application.findById(application._id));

    notifyRoles(ROLE_GROUPS.FRONT_OFFICE, {
      type: 'Application',
      title: `Application ${application.applicationNumber} ${status}`,
      message: `${application.firstName} ${application.lastName} — reviewed by ${req.user.firstName || 'staff'}.`,
      link: '/applications',
      excludeUserId: req.user._id
    });

    res.json({
      message: `Application ${status.toLowerCase()} successfully`,
      application: updatedApplication
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to review application' });
  }
});

// Change application status (Submitted / UnderReview / Approved / Rejected / Withdrawn)
router.post('/:id/status', authenticate, authorize('SuperAdmin', 'Principal', 'FrontOffice'), [
  body('status').isIn(['Submitted', 'UnderReview', 'Approved', 'Rejected', 'Withdrawn']),
  body('remarks').optional()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { status, remarks } = req.body;

    const application = await Application.findOne({ _id: req.params.id, deletedAt: null });
    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }

    if (application.status === status) {
      return res.status(400).json({ error: `Application is already ${status}` });
    }

    // Terminal states cannot be moved out of via this endpoint
    if (['Rejected', 'Withdrawn'].includes(application.status)) {
      return res.status(400).json({ error: `Cannot change status of a ${application.status.toLowerCase()} application` });
    }

    application.status = status;
    if (['UnderReview', 'Approved', 'Rejected'].includes(status)) {
      application.reviewedBy = req.user._id;
      application.reviewedAt = new Date();
    }
    if (remarks) application.remarks = remarks;
    application.statusHistory.push({
      status,
      changedBy: req.user._id,
      remarks: remarks || null
    });

    await application.save();

    const updatedApplication = await populateRefs(Application.findById(application._id));

    if (status !== 'Submitted') {
      notifyRoles(ROLE_GROUPS.FRONT_OFFICE, {
        type: 'Application',
        title: `Application ${application.applicationNumber} → ${status}`,
        message: `${application.firstName} ${application.lastName}`,
        link: '/applications',
        excludeUserId: req.user._id
      });
    }

    res.json({
      message: `Application status updated to ${status}`,
      application: updatedApplication
    });
  } catch (error) {
    console.error('Update application status error:', error);
    res.status(500).json({ error: 'Failed to update application status' });
  }
});

// Add a document to an application
router.post('/:id/documents', authenticate, authorize('SuperAdmin', 'Principal', 'FrontOffice'), [
  body('name').notEmpty().trim(),
  body('url').notEmpty().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const application = await Application.findOne({ _id: req.params.id, deletedAt: null });
    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }

    application.documents.push({
      name: req.body.name,
      url: req.body.url,
      uploadedAt: new Date()
    });

    await application.save();

    res.status(201).json({
      message: 'Document added successfully',
      application: await populateRefs(Application.findById(application._id))
    });
  } catch (error) {
    console.error('Add application document error:', error);
    res.status(500).json({ error: 'Failed to add document' });
  }
});

// Delete application
router.delete('/:id', authenticate, authorize('SuperAdmin', 'Principal'), async (req, res) => {
  try {
    const application = await Application.findById(req.params.id);
    if (!application || application.deletedAt) {
      return res.status(404).json({ error: 'Application not found' });
    }

    application.deletedAt = new Date();
    await application.save();

    res.json({ message: 'Application deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete application' });
  }
});

module.exports = router;
