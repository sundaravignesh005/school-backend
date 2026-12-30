const express = require('express');
const { body, validationResult } = require('express-validator');
const Enquiry = require('./enquiry.model');
const { authenticate, authorize } = require('../../middleware/auth');
const IdGeneratorUtil = require('../../utils/id-generator.util');
const { notifyRoles, ROLE_GROUPS } = require('../notifications/notification.service');

const router = express.Router();

// Get all enquiries
router.get('/', authenticate, authorize('SuperAdmin', 'Principal', 'FrontOffice'), async (req, res) => {
  try {
    const { status, priority } = req.query;
    const query = { deletedAt: null };
    
    if (status) query.status = status;
    if (priority) query.priority = priority;

    const enquiries = await Enquiry.find(query)
      .populate('classInterestedIn')
      .populate('assignedTo', 'firstName lastName')
      .populate('createdBy', 'firstName lastName')
      .sort({ enquiryDate: -1 });
    
    res.json(enquiries);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch enquiries' });
  }
});

// Create enquiry
router.post('/', authenticate, authorize('SuperAdmin', 'Principal', 'FrontOffice'), [
  body('studentName').notEmpty().trim(),
  body('parentName').notEmpty().trim(),
  body('parentPhone').notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    // Generate enquiry number
    const year = new Date().getFullYear();
    const count = await Enquiry.countDocuments();
    const enquiryNumber = `ENQ-${year}-${String(count + 1).padStart(5, '0')}`;

    const enquiry = await Enquiry.create({
      ...req.body,
      enquiryNumber,
      createdBy: req.user._id
    });
    
    const populatedEnquiry = await Enquiry.findById(enquiry._id)
      .populate('classInterestedIn')
      .populate('assignedTo', 'firstName lastName')
      .populate('createdBy', 'firstName lastName');

    res.status(201).json({
      message: 'Enquiry created successfully',
      enquiry: populatedEnquiry
    });
  } catch (error) {
    console.error('Create enquiry error:', error);
    res.status(500).json({ error: 'Failed to create enquiry' });
  }
});

// Get enquiry by ID
router.get('/:id', authenticate, authorize('SuperAdmin', 'Principal', 'FrontOffice'), async (req, res) => {
  try {
    const enquiry = await Enquiry.findOne({ _id: req.params.id, deletedAt: null })
      .populate('classInterestedIn')
      .populate('assignedTo', 'firstName lastName')
      .populate('createdBy', 'firstName lastName')
      .populate('applicationId');

    if (!enquiry) {
      return res.status(404).json({ error: 'Enquiry not found' });
    }

    res.json(enquiry);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch enquiry' });
  }
});

// Update enquiry
router.put('/:id', authenticate, authorize('SuperAdmin', 'Principal', 'FrontOffice'), async (req, res) => {
  try {
    const enquiry = await Enquiry.findOne({ _id: req.params.id, deletedAt: null });
    if (!enquiry) {
      return res.status(404).json({ error: 'Enquiry not found' });
    }

    const allowedFields = [
      'studentName', 'dateOfBirth', 'gender', 'classInterestedIn',
      'parentName', 'parentPhone', 'parentEmail', 'city', 'state',
      'status', 'priority', 'nextFollowUpDate', 'remarks', 'assignedTo'
    ];
    
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        enquiry[field] = req.body[field];
      }
    });

    await enquiry.save();

    const updatedEnquiry = await Enquiry.findById(enquiry._id)
      .populate('classInterestedIn')
      .populate('assignedTo', 'firstName lastName');

    res.json({
      message: 'Enquiry updated successfully',
      enquiry: updatedEnquiry
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update enquiry' });
  }
});

// Convert enquiry into an admission application.
// Prefills the application from enquiry data; staff may pass overrides for
// fields the enquiry did not capture (address, parent split, etc.).
router.post('/:id/convert-to-application', authenticate, authorize('SuperAdmin', 'Principal', 'FrontOffice'), async (req, res) => {
  try {
    const enquiry = await Enquiry.findOne({ _id: req.params.id, deletedAt: null });
    if (!enquiry) {
      return res.status(404).json({ error: 'Enquiry not found' });
    }

    // Prevent duplicate conversion
    if (enquiry.applicationId || enquiry.status === 'Converted') {
      return res.status(409).json({
        error: 'This enquiry has already been converted to an application',
        applicationId: enquiry.applicationId
      });
    }

    const Application = require('../applications/application.model');
    const AcademicYear = require('../academic-years/academic-year.model');

    // Split student name into first/last (staff can override via body)
    const nameParts = enquiry.studentName.trim().split(/\s+/);
    const firstName = req.body.firstName || nameParts[0];
    const lastName = req.body.lastName || nameParts.slice(1).join(' ');

    // Resolve academic year: body override -> current academic year
    let academicYearId = req.body.academicYearId;
    if (!academicYearId) {
      const currentYear = await AcademicYear.findOne({ isCurrent: true, deletedAt: null });
      academicYearId = currentYear ? currentYear._id : undefined;
    }

    const payload = {
      enquiryId: enquiry._id,
      firstName,
      lastName,
      dateOfBirth: req.body.dateOfBirth || enquiry.dateOfBirth,
      gender: req.body.gender || enquiry.gender,
      classAppliedFor: req.body.classAppliedFor || enquiry.classInterestedIn,
      academicYearId,
      fatherName: req.body.fatherName !== undefined ? req.body.fatherName : enquiry.parentName,
      fatherPhone: req.body.fatherPhone !== undefined ? req.body.fatherPhone : enquiry.parentPhone,
      fatherEmail: req.body.fatherEmail !== undefined ? req.body.fatherEmail : enquiry.parentEmail,
      motherName: req.body.motherName,
      motherPhone: req.body.motherPhone,
      motherEmail: req.body.motherEmail,
      motherOccupation: req.body.motherOccupation,
      addressLine1: req.body.addressLine1,
      addressLine2: req.body.addressLine2,
      city: req.body.city !== undefined ? req.body.city : enquiry.city,
      state: req.body.state !== undefined ? req.body.state : enquiry.state,
      pincode: req.body.pincode,
      remarks: req.body.remarks !== undefined ? req.body.remarks : enquiry.remarks,
      createdBy: req.user._id
    };

    // Report missing required fields so staff can complete them
    const missing = [];
    ['lastName', 'dateOfBirth', 'gender', 'classAppliedFor', 'academicYearId',
     'addressLine1', 'city', 'state', 'pincode'].forEach(field => {
      if (!payload[field]) missing.push(field);
    });
    if (missing.length > 0) {
      return res.status(400).json({
        error: 'Missing required admission details. Please provide them and retry.',
        missing,
        enquiry: {
          studentName: enquiry.studentName,
          parentName: enquiry.parentName,
          parentPhone: enquiry.parentPhone,
          parentEmail: enquiry.parentEmail,
          classInterestedIn: enquiry.classInterestedIn,
          city: enquiry.city,
          state: enquiry.state
        }
      });
    }

    // Generate application number (same format as application creation) with
    // retry on unique collision.
    const year = new Date().getFullYear();
    let application = null;
    for (let attempt = 0; attempt < 5 && !application; attempt++) {
      const count = await Application.countDocuments();
      const applicationNumber = `APP-${year}-${String(count + 1 + attempt).padStart(5, '0')}`;
      try {
        application = await Application.create({
          ...payload,
          applicationNumber,
          status: 'Submitted',
          statusHistory: [{
            status: 'Submitted',
            changedBy: req.user._id,
            remarks: `Converted from enquiry ${enquiry.enquiryNumber}`
          }]
        });
      } catch (err) {
        if (err.code === 11000) continue; // number collision, retry
        throw err;
      }
    }

    if (!application) {
      return res.status(500).json({ error: 'Failed to generate a unique application number' });
    }

    // Mark enquiry as converted (historical data is preserved)
    enquiry.status = 'Converted';
    enquiry.applicationId = application._id;
    enquiry.convertedAt = new Date();
    await enquiry.save();

    const populatedApplication = await Application.findById(application._id)
      .populate('classAppliedFor')
      .populate('academicYearId')
      .populate('enquiryId', 'enquiryNumber studentName')
      .populate('createdBy', 'firstName lastName');

    // Notify admins/front-office that a new application was created
    notifyRoles(ROLE_GROUPS.ADMINS, {
      type: 'Application',
      title: `New application ${application.applicationNumber}`,
      message: `Created from enquiry ${enquiry.enquiryNumber} for ${application.firstName} ${application.lastName}.`,
      link: '/applications',
      excludeUserId: req.user._id
    });

    res.status(201).json({
      message: 'Application created from enquiry successfully',
      application: populatedApplication,
      enquiry: {
        _id: enquiry._id,
        enquiryNumber: enquiry.enquiryNumber,
        status: enquiry.status,
        convertedAt: enquiry.convertedAt
      }
    });
  } catch (error) {
    console.error('Convert enquiry error:', error);
    res.status(500).json({ error: 'Failed to convert enquiry to application' });
  }
});

// Delete enquiry
router.delete('/:id', authenticate, authorize('SuperAdmin', 'Principal'), async (req, res) => {
  try {
    const enquiry = await Enquiry.findById(req.params.id);
    if (!enquiry || enquiry.deletedAt) {
      return res.status(404).json({ error: 'Enquiry not found' });
    }

    enquiry.deletedAt = new Date();
    await enquiry.save();

    res.json({ message: 'Enquiry deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete enquiry' });
  }
});

module.exports = router;
