const express = require('express');
const mongoose = require('mongoose');
const { body, validationResult } = require('express-validator');
const Admission = require('./admission.model');
const Application = require('../applications/application.model');
const Student = require('../students/student.model');
const Guardian = require('../guardians/guardian.model');
const StudentGuardian = require('../guardians/student-guardian.model');
const Section = require('../sections/section.model');
const { authenticate, authorize } = require('../../middleware/auth');
const IdGeneratorUtil = require('../../utils/id-generator.util');
const { notifyRoles, ROLE_GROUPS } = require('../notifications/notification.service');

const router = express.Router();

const populateRefs = (query) => query
  .populate('applicationId', 'applicationNumber firstName lastName status fatherPhone fatherEmail motherPhone motherEmail classAppliedFor')
  .populate('studentId', 'studentId firstName lastName')
  .populate('academicYearId')
  .populate('classId')
  .populate('sectionId')
  .populate('guardianIds', 'firstName lastName relationship phone')
  .populate('confirmedBy', 'firstName lastName')
  .populate('createdBy', 'firstName lastName');

// Run `work(session)` inside a MongoDB transaction when supported
// (replica set). Falls back to a non-transactional run on standalone
// MongoDB, with manual cleanup of partially created records.
async function runWithOptionalTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (err) {
    const msg = String((err && err.message) || err);
    if (/replica set|transaction numbers are only allowed|transactions? (are )?not supported/i.test(msg)) {
      return await work(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

// Next free roll number within a class+section+academic year
async function nextRollNumber(classId, sectionId, academicYearId) {
  const students = await Student.find({
    classId,
    sectionId,
    academicYearId,
    deletedAt: null,
    rollNumber: { $exists: true, $nin: [null, ''] }
  }).select('rollNumber');

  let max = 0;
  students.forEach(s => {
    const n = parseInt(s.rollNumber, 10);
    if (!Number.isNaN(n) && n > max) max = n;
  });
  return String(max + 1);
}

function splitName(fullName) {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  return {
    firstName: parts[0] || 'Unknown',
    lastName: parts.slice(1).join(' ') || parts[0] || 'Unknown'
  };
}

// Find an existing guardian by phone or create a new one.
// Returns { guardian, created } — `created` is true when a new doc was made
// so the caller can roll it back on failure.
async function findOrCreateGuardian(data, session, createdGuardians) {
  const existing = await Guardian.findOne({
    phone: data.phone,
    deletedAt: null
  }).session(session || null);

  if (existing) return { guardian: existing, created: false };

  const { firstName, lastName } = splitName(data.name);
  const guardian = await Guardian.create([{
    firstName,
    lastName,
    relationship: data.relationship,
    phone: data.phone,
    email: data.email || undefined,
    occupation: data.occupation || undefined,
    addressLine1: data.addressLine1 || undefined,
    city: data.city || undefined,
    state: data.state || undefined,
    pincode: data.pincode || undefined
  }], { session: session || undefined });

  createdGuardians.push(guardian[0]);
  return { guardian: guardian[0], created: true };
}

// Get all admissions
router.get('/', authenticate, authorize('SuperAdmin', 'Principal', 'FrontOffice'), async (req, res) => {
  try {
    const { status, classId, academicYearId } = req.query;
    const query = { deletedAt: null };

    if (status) query.status = status;
    if (classId) query.classId = classId;
    if (academicYearId) query.academicYearId = academicYearId;

    const admissions = await populateRefs(Admission.find(query))
      .sort({ createdAt: -1 });

    res.json(admissions);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch admissions' });
  }
});

// Get admission by ID
router.get('/:id', authenticate, authorize('SuperAdmin', 'Principal', 'FrontOffice'), async (req, res) => {
  try {
    const admission = await populateRefs(Admission.findOne({ _id: req.params.id, deletedAt: null }));

    if (!admission) {
      return res.status(404).json({ error: 'Admission not found' });
    }

    res.json(admission);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch admission' });
  }
});

// Create admission from an approved application
router.post('/', authenticate, authorize('SuperAdmin', 'Principal', 'FrontOffice'), [
  body('applicationId').notEmpty(),
  body('sectionId').optional(),
  body('rollNumber').optional(),
  body('remarks').optional()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const application = await Application.findOne({
      _id: req.body.applicationId,
      deletedAt: null
    });

    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }

    if (application.status !== 'Approved') {
      return res.status(400).json({
        error: `Only approved applications can be admitted. Current status: ${application.status}`
      });
    }

    if (application.admissionId) {
      return res.status(409).json({
        error: 'An admission already exists for this application',
        admissionId: application.admissionId
      });
    }

    const existing = await Admission.findOne({
      applicationId: application._id,
      deletedAt: null
    });
    if (existing) {
      return res.status(409).json({
        error: 'An admission already exists for this application',
        admissionId: existing._id
      });
    }

    // Validate section belongs to the applied class when provided
    if (req.body.sectionId) {
      const section = await Section.findOne({ _id: req.body.sectionId, deletedAt: null });
      if (!section) {
        return res.status(400).json({ error: 'Section not found' });
      }
      if (String(section.classId) !== String(application.classAppliedFor)) {
        return res.status(400).json({ error: 'Section does not belong to the applied class' });
      }
    }

    // Generate admission number with retry on collision
    const year = new Date().getFullYear();
    let admission = null;
    for (let attempt = 0; attempt < 5 && !admission; attempt++) {
      const count = await Admission.countDocuments();
      const admissionNumber = `ADM-${year}-${String(count + 1 + attempt).padStart(5, '0')}`;
      try {
        admission = await Admission.create({
          admissionNumber,
          applicationId: application._id,
          academicYearId: application.academicYearId,
          classId: application.classAppliedFor,
          sectionId: req.body.sectionId || undefined,
          rollNumber: req.body.rollNumber || undefined,
          admissionDate: req.body.admissionDate || new Date(),
          remarks: req.body.remarks,
          status: 'Pending',
          createdBy: req.user._id
        });
      } catch (err) {
        if (err.code === 11000) continue;
        throw err;
      }
    }

    if (!admission) {
      return res.status(500).json({ error: 'Failed to generate a unique admission number' });
    }

    // Link back to the application
    application.admissionId = admission._id;
    await application.save();

    notifyRoles(ROLE_GROUPS.FRONT_OFFICE, {
      type: 'Admission',
      title: `New admission ${admission.admissionNumber} initiated`,
      message: `For ${application.firstName} ${application.lastName} (${application.applicationNumber}) — pending confirmation.`,
      link: '/admissions',
      excludeUserId: req.user._id
    });

    const populated = await populateRefs(Admission.findById(admission._id));

    res.status(201).json({
      message: 'Admission created successfully',
      admission: populated
    });
  } catch (error) {
    console.error('Create admission error:', error);
    res.status(500).json({ error: 'Failed to create admission' });
  }
});

// Confirm admission: create guardians + student record
router.post('/:id/confirm', authenticate, authorize('SuperAdmin', 'Principal', 'FrontOffice'), async (req, res) => {
  try {
    const admission = await Admission.findOne({ _id: req.params.id, deletedAt: null });
    if (!admission) {
      return res.status(404).json({ error: 'Admission not found' });
    }

    if (admission.status !== 'Pending') {
      return res.status(400).json({ error: `Admission is already ${admission.status}` });
    }

    if (admission.studentId) {
      return res.status(409).json({ error: 'Student record already exists for this admission' });
    }

    const application = await Application.findOne({
      _id: admission.applicationId,
      deletedAt: null
    });
    if (!application) {
      return res.status(404).json({ error: 'Linked application not found' });
    }

    // Resolve section (required by Student model)
    const sectionId = req.body.sectionId || admission.sectionId;
    if (!sectionId) {
      return res.status(400).json({ error: 'sectionId is required to confirm admission' });
    }
    const section = await Section.findOne({ _id: sectionId, deletedAt: null });
    if (!section) {
      return res.status(400).json({ error: 'Section not found' });
    }
    if (String(section.classId) !== String(application.classAppliedFor)) {
      return res.status(400).json({ error: 'Section does not belong to the applied class' });
    }

    // Resolve contact phone (required by Student model)
    const phone = req.body.phone || application.fatherPhone || application.motherPhone;
    if (!phone) {
      return res.status(400).json({ error: 'A contact phone number is required to create the student record' });
    }

    const rollNumber = req.body.rollNumber || admission.rollNumber ||
      await nextRollNumber(application.classAppliedFor, sectionId, application.academicYearId);

    const createdGuardians = [];
    let student = null;
    const studentGuardianLinks = [];

    const work = async (session) => {
      const sess = session || undefined;

      // Guardians from application parent details (dedupe by phone)
      const guardianSpecs = [];
      if (application.fatherName || application.fatherPhone) {
        guardianSpecs.push({
          name: application.fatherName || 'Father',
          relationship: 'Father',
          phone: application.fatherPhone,
          email: application.fatherEmail,
          occupation: application.fatherOccupation
        });
      }
      if (application.motherName || application.motherPhone) {
        guardianSpecs.push({
          name: application.motherName || 'Mother',
          relationship: 'Mother',
          phone: application.motherPhone,
          email: application.motherEmail,
          occupation: application.motherOccupation
        });
      }
      // Fallback: enquiry-converted applications store the contact parent in father fields;
      // if no guardian could be derived but a phone exists, create a generic guardian.
      if (guardianSpecs.length === 0 && phone) {
        guardianSpecs.push({ name: 'Parent', relationship: 'Guardian', phone });
      }

      const guardians = [];
      for (const spec of guardianSpecs) {
        if (!spec.phone) continue;
        const { guardian } = await findOrCreateGuardian(
          { ...spec, addressLine1: application.addressLine1, city: application.city, state: application.state, pincode: application.pincode },
          session, createdGuardians
        );
        guardians.push(guardian);
      }

      // Generate a unique student ID (retry on collision)
      let createdStudent = null;
      for (let attempt = 0; attempt < 5 && !createdStudent; attempt++) {
        const studentId = await IdGeneratorUtil.generateStudentId(new Date());
        try {
          createdStudent = await Student.create([{
            studentId,
            applicationId: application._id,
            firstName: application.firstName,
            lastName: application.lastName,
            dateOfBirth: application.dateOfBirth,
            gender: application.gender,
            admissionDate: admission.admissionDate || new Date(),
            academicYearId: application.academicYearId,
            classId: application.classAppliedFor,
            sectionId,
            rollNumber,
            status: 'Active',
            addressLine1: application.addressLine1,
            addressLine2: application.addressLine2,
            city: application.city,
            state: application.state,
            pincode: application.pincode,
            phone,
            email: req.body.email || application.fatherEmail || application.motherEmail || undefined,
            createdBy: req.user._id
          }], { session: sess });
        } catch (err) {
          if (err.code === 11000) continue;
          throw err;
        }
      }
      if (!createdStudent) {
        throw new Error('Failed to generate a unique student ID');
      }
      student = createdStudent[0];

      // Link guardians to student
      for (let i = 0; i < guardians.length; i++) {
        const link = await StudentGuardian.create([{
          studentId: student._id,
          guardianId: guardians[i]._id,
          isPrimary: i === 0
        }], { session: sess });
        studentGuardianLinks.push(link[0]);
      }

      // Finalize admission
      admission.sectionId = sectionId;
      admission.rollNumber = rollNumber;
      admission.guardianIds = guardians.map(g => g._id);
      admission.studentId = student._id;
      admission.status = 'Confirmed';
      admission.confirmedAt = new Date();
      admission.confirmedBy = req.user._id;
      await admission.save({ session: sess });

      // Reference the admission on the application
      application.admissionId = admission._id;
      await application.save({ session: sess });

      return student;
    };

    try {
      await runWithOptionalTransaction(async (session) => {
        try {
          await work(session);
        } catch (err) {
          // Non-transactional fallback: undo partial writes
          if (!session) {
            for (const link of studentGuardianLinks) await link.deleteOne().catch(() => {});
            if (student) await Student.deleteOne({ _id: student._id }).catch(() => {});
            for (const g of createdGuardians) await Guardian.deleteOne({ _id: g._id }).catch(() => {});
          }
          throw err;
        }
      });
    } catch (err) {
      if (err && err.code === 11000) {
        return res.status(409).json({ error: 'Duplicate record', field: err.keyPattern });
      }
      throw err;
    }

    notifyRoles([...ROLE_GROUPS.FRONT_OFFICE, ...ROLE_GROUPS.ACCOUNTS], {
      type: 'Admission',
      title: `Admission ${admission.admissionNumber} confirmed`,
      message: `Student ${student.studentId} — ${application.firstName} ${application.lastName} enrolled in ${section.name}.`,
      link: '/admissions',
      excludeUserId: req.user._id
    });

    const populated = await populateRefs(Admission.findById(admission._id));

    res.json({
      message: 'Admission confirmed and student created successfully',
      admission: populated,
      student
    });
  } catch (error) {
    console.error('Confirm admission error:', error);
    res.status(500).json({ error: error.message || 'Failed to confirm admission' });
  }
});

// Cancel a pending admission
router.post('/:id/cancel', authenticate, authorize('SuperAdmin', 'Principal'), async (req, res) => {
  try {
    const admission = await Admission.findOne({ _id: req.params.id, deletedAt: null });
    if (!admission) {
      return res.status(404).json({ error: 'Admission not found' });
    }

    if (admission.status !== 'Pending') {
      return res.status(400).json({ error: `Cannot cancel a ${admission.status.toLowerCase()} admission` });
    }

    admission.status = 'Cancelled';
    if (req.body.remarks) admission.remarks = req.body.remarks;
    await admission.save();

    res.json({
      message: 'Admission cancelled successfully',
      admission: await populateRefs(Admission.findById(admission._id))
    });
  } catch (error) {
    console.error('Cancel admission error:', error);
    res.status(500).json({ error: 'Failed to cancel admission' });
  }
});

module.exports = router;
