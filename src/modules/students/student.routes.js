
const express = require('express');
const { body, validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const Student = require('./student.model');
const Guardian = require('../guardians/guardian.model');
const StudentGuardian = require('../guardians/student-guardian.model');
const User = require('../users/user.model');
const Role = require('../users/role.model');
const { authenticate, authorize } = require('../../middleware/auth');
const IdGeneratorUtil = require('../../utils/id-generator.util');
const EmailUtil = require('../../utils/email.util');

const router = express.Router();

// ==========================================
// GET ALL STUDENTS
// ==========================================
router.get('/', authenticate, async (req, res) => {
  try {
    const { status, classId, sectionId, search, limit } = req.query;

    const query = { deletedAt: null };

    // Apply filters
    if (status) query.status = status;
    if (classId) query.classId = classId;
    if (sectionId) query.sectionId = sectionId;

    if (search) {
      query.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { studentId: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } }
      ];
    }

    const students = await Student.find(query)
      .populate('classId')
      .populate('sectionId')
      .populate('academicYearId')
      .limit(limit ? parseInt(limit, 10) : 100)
      .sort({ createdAt: -1 });

    res.json({
      data: students,
      total: students.length
    });

  } catch (error) {
    console.error('Fetch students error:', error);

    res.status(500).json({
      error: 'Failed to fetch students',
      message: error.message
    });
  }
});


// ==========================================
// CREATE STUDENT WITH COMBINED STUDENT-PARENT ACCOUNT
// ==========================================
router.post(
  '/',
  authenticate,
  authorize('SuperAdmin', 'Principal', 'FrontOffice'),
  [
    body('firstName').notEmpty().trim(),
    body('lastName').notEmpty().trim(),
    body('dateOfBirth').isISO8601(),
    body('gender').isIn(['Male', 'Female', 'Other']),
    body('classId').notEmpty(),
    body('sectionId').notEmpty(),
    body('addressLine1').notEmpty(),
    body('phone').notEmpty(),
    // Parent/Guardian information (required)
    body('parentFirstName').notEmpty().trim(),
    body('parentLastName').notEmpty().trim(),
    body('parentEmail').isEmail().normalizeEmail(),
    body('parentPhone').notEmpty().trim(),
    body('parentRelationship').isIn(['Father', 'Mother', 'Guardian', 'Other'])
  ],
  async (req, res) => {
    try {
      // Validate request
      const errors = validationResult(req);

      if (!errors.isEmpty()) {
        return res.status(400).json({
          errors: errors.array()
        });
      }

      const {
        firstName,
        lastName,
        dateOfBirth,
        gender,
        bloodGroup,
        placeOfBirth,
        motherTongue,
        religion,
        caste,
        nationality,
        aadharNumber,
        academicYearId,
        classId,
        sectionId,
        rollNumber,
        addressLine1,
        addressLine2,
        city,
        state,
        pincode,
        phone,
        email,
        // Parent fields
        parentFirstName,
        parentLastName,
        parentEmail,
        parentPhone,
        parentRelationship,
        parentOccupation,
        parentAadharNumber
      } = req.body;

      // Check if parent email already exists
      const existingUser = await User.findOne({ 
        email: parentEmail, 
        deletedAt: null 
      });

      if (existingUser) {
        return res.status(400).json({
          error: 'A user account with this parent email already exists. Please use a different email address.'
        });
      }

      // Get current academic year if not provided
      const AcademicYear = require('../academic-years/academic-year.model');
      const Class = require('../classes/class.model');
      const Section = require('../sections/section.model');

      let currentAcademicYearId = academicYearId;

      if (!currentAcademicYearId) {
        const currentYear = await AcademicYear.findOne({
          isCurrent: true
        });

        if (currentYear) {
          currentAcademicYearId = currentYear._id;
        }
      }

      // Get class and section details for email
      const classDoc = await Class.findById(classId);
      const sectionDoc = await Section.findById(sectionId);

      // Generate student ID
      const studentId = await IdGeneratorUtil.generateStudentId(
        new Date()
      );

      // Generate temporary password
      const temporaryPassword = EmailUtil.generateTemporaryPassword();
      const passwordHash = await bcrypt.hash(temporaryPassword, 12);

      // Find or get Student role (this will be used for the combined account)
      let studentRole = await Role.findOne({ name: 'Student' });
      
      if (!studentRole) {
        // If Student role doesn't exist, create it
        studentRole = await Role.create({
          name: 'Student',
          description: 'Combined Student-Parent Portal Access',
          permissions: ['view:own_student_data', 'view:own_attendance', 'view:own_marks', 'view:homework', 'view:notices', 'view:timetable']
        });
      }

      // Create student
      const student = await Student.create({
        studentId,
        firstName,
        lastName,
        dateOfBirth,
        gender,
        bloodGroup: bloodGroup || 'Unknown',
        placeOfBirth,
        motherTongue,
        religion,
        caste,
        nationality,
        aadharNumber,
        admissionDate: new Date(),
        academicYearId: currentAcademicYearId,
        classId,
        sectionId,
        rollNumber,
        status: 'Active',
        addressLine1,
        addressLine2,
        city: city || '',
        state: state || '',
        pincode: pincode || '',
        phone,
        email,
        createdBy: req.user._id
      });

      // Create ONE combined User account linked to the student
      const user = await User.create({
        email: parentEmail,
        passwordHash,
        roleId: studentRole._id,
        firstName: parentFirstName,
        lastName: parentLastName,
        isActive: true,
        studentId: student._id,  // Link user to student
        requirePasswordChange: true  // Force password change on first login
      });

      // Create Guardian record
      const guardian = await Guardian.create({
        firstName: parentFirstName,
        lastName: parentLastName,
        relationship: parentRelationship,
        phone: parentPhone,
        email: parentEmail,
        occupation: parentOccupation || '',
        aadharNumber: parentAadharNumber || '',
        addressLine1: addressLine1,
        addressLine2: addressLine2 || '',
        city: city || '',
        state: state || '',
        pincode: pincode || '',
        userId: user._id  // Link guardian to user account
      });

      // Create Student-Guardian relationship
      await StudentGuardian.create({
        studentId: student._id,
        guardianId: guardian._id,
        isPrimary: true
      });

      // Send email with credentials
      const emailResult = await EmailUtil.sendStudentCredentials({
        parentEmail,
        parentName: `${parentFirstName} ${parentLastName}`,
        studentName: `${firstName} ${lastName}`,
        studentId,
        className: classDoc?.name || 'N/A',
        sectionName: sectionDoc?.name || 'N/A',
        loginEmail: parentEmail,
        temporaryPassword
      });

      // Populate references
      const populatedStudent = await Student.findById(student._id)
        .populate('classId')
        .populate('sectionId')
        .populate('academicYearId');

      return res.status(201).json({
        message: 'Student and combined Student-Parent account created successfully',
        student: populatedStudent,
        guardian: {
          id: guardian._id,
          name: `${guardian.firstName} ${guardian.lastName}`,
          email: guardian.email,
          phone: guardian.phone
        },
        account: {
          userId: user._id,
          email: user.email,
          studentId: student._id
        },
        emailDelivery: {
          sent: emailResult.success,
          error: emailResult.error || null,
          messageId: emailResult.messageId || null
        }
      });

    } catch (error) {
      console.error('Create student error:', error);

      return res.status(500).json({
        error: error.message || 'Failed to create student'
      });
    }
  }
);


// ==========================================
// RESEND LOGIN CREDENTIALS TO PARENT EMAIL
// ==========================================
router.post('/:id/resend-credentials', authenticate, authorize('SuperAdmin', 'Principal', 'FrontOffice'), async (req, res) => {
  try {
    const student = await Student.findOne({ _id: req.params.id, deletedAt: null })
      .populate('classId')
      .populate('sectionId');

    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    // Find the user account linked to this student
    const user = await User.findOne({ studentId: student._id, deletedAt: null });

    if (!user) {
      return res.status(404).json({ error: 'Student account not found' });
    }

    // Find the primary guardian
    const studentGuardian = await StudentGuardian.findOne({ 
      studentId: student._id 
    }).populate('guardianId');

    if (!studentGuardian || !studentGuardian.guardianId) {
      return res.status(404).json({ error: 'Guardian information not found' });
    }

    const guardian = studentGuardian.guardianId;

    // Generate new temporary password
    const temporaryPassword = EmailUtil.generateTemporaryPassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, 12);

    // Update user password
    user.passwordHash = passwordHash;
    user.requirePasswordChange = true;
    await user.save();

    // Resend email
    const emailResult = await EmailUtil.sendStudentCredentials({
      parentEmail: guardian.email,
      parentName: `${guardian.firstName} ${guardian.lastName}`,
      studentName: `${student.firstName} ${student.lastName}`,
      studentId: student.studentId,
      className: student.classId?.name || 'N/A',
      sectionName: student.sectionId?.name || 'N/A',
      loginEmail: user.email,
      temporaryPassword
    });

    if (emailResult.success) {
      return res.json({
        message: 'Credentials resent successfully',
        emailSent: true,
        recipientEmail: guardian.email
      });
    } else {
      return res.status(500).json({
        error: 'Failed to send email',
        details: emailResult.error
      });
    }

  } catch (error) {
    console.error('Resend credentials error:', error);
    return res.status(500).json({ error: 'Failed to resend credentials' });
  }
});


// ==========================================
// GET STUDENT BY ID
// ==========================================
router.get('/:id', authenticate, async (req, res) => {
  try {
    const student = await Student.findOne({
      _id: req.params.id,
      deletedAt: null
    })
      .populate('classId')
      .populate('sectionId')
      .populate('academicYearId')
      .populate('createdBy', 'firstName lastName email');

    if (!student) {
      return res.status(404).json({
        error: 'Student not found'
      });
    }

    return res.json(student);

  } catch (error) {
    console.error('Fetch student error:', error);

    return res.status(500).json({
      error: 'Failed to fetch student'
    });
  }
});


// ==========================================
// UPDATE STUDENT
// ==========================================
router.put(
  '/:id',
  authenticate,
  authorize('SuperAdmin', 'Principal', 'FrontOffice'),
  async (req, res) => {
    try {
      const student = await Student.findOne({
        _id: req.params.id,
        deletedAt: null
      });

      if (!student) {
        return res.status(404).json({
          error: 'Student not found'
        });
      }

      // Allowed update fields
      const allowedFields = [
        'firstName',
        'lastName',
        'dateOfBirth',
        'gender',
        'bloodGroup',
        'placeOfBirth',
        'motherTongue',
        'religion',
        'caste',
        'nationality',
        'aadharNumber',
        'classId',
        'sectionId',
        'rollNumber',
        'status',
        'addressLine1',
        'addressLine2',
        'city',
        'state',
        'pincode',
        'phone',
        'email'
      ];

      allowedFields.forEach(field => {
        if (req.body[field] !== undefined) {
          student[field] = req.body[field];
        }
      });

      await student.save();

      const updatedStudent = await Student.findById(student._id)
        .populate('classId')
        .populate('sectionId')
        .populate('academicYearId');

      return res.json({
        message: 'Student updated successfully',
        student: updatedStudent
      });

    } catch (error) {
      console.error('Update student error:', error);

      return res.status(500).json({
        error: 'Failed to update student'
      });
    }
  }
);


// ==========================================
// DELETE STUDENT (SOFT DELETE)
// ==========================================
router.delete(
  '/:id',
  authenticate,
  authorize('SuperAdmin', 'Principal'),
  async (req, res) => {
    try {
      const student = await Student.findById(req.params.id);

      if (!student || student.deletedAt) {
        return res.status(404).json({
          error: 'Student not found'
        });
      }


      student.deletedAt = new Date();

      await student.save();

      return res.json({
        message: 'Student deleted successfully'
      });


    } catch (error) {
      console.error('Delete student error:', error);


      return res.status(500).json({
        error: 'Failed to delete student'
      });
    }
  }
);



module.exports = router;
