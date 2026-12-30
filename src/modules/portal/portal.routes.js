const express = require('express');
const { authenticate } = require('../../middleware/auth');
const Student = require('../students/student.model');
const Guardian = require('../guardians/guardian.model');
const StudentGuardian = require('../guardians/student-guardian.model');
const Attendance = require('../attendance/attendance.model');
const Marks = require('../marks/marks.model');
const Homework = require('../homework/homework.model');
const Notice = require('../notices/notice.model');
const Section = require('../sections/section.model');
const { Slot, Profile } = require('../timetable/timetable.model');

const router = express.Router();

const getStudentNoticeQuery = (student, now = new Date()) => ({
  isActive: true,
  publishDate: { $lte: now },
  deletedAt: null,
  $and: [
    {
      $or: [
        { targetAudience: 'All' },
        { targetAudience: 'Students', targetClasses: { $size: 0 } },
        { targetAudience: 'Students', targetClasses: { $exists: false } },
        { targetClasses: student.classId }
      ]
    },
    {
      $or: [
        { expiryDate: null },
        { expiryDate: { $gte: now } }
      ]
    }
  ]
});

// Middleware to verify student portal access
const verifyStudentPortalAccess = async (req, res, next) => {
  try {
    const user = req.user;

    // Check if user has a linked student
    if (!user.studentId) {
      return res.status(403).json({ 
        error: 'Access denied. This account is not linked to a student.' 
      });
    }

    // Verify student exists and is active
    const student = await Student.findOne({
      _id: user.studentId,
      deletedAt: null
    });

    if (!student) {
      return res.status(404).json({ error: 'Linked student not found' });
    }

    if (student.status !== 'Active') {
      return res.status(403).json({ 
        error: 'Student account is not active' 
      });
    }

    // Attach student to request for use in routes
    req.student = student;
    next();
  } catch (error) {
    console.error('Portal access verification error:', error);
    return res.status(500).json({ error: 'Failed to verify portal access' });
  }
};

// ==========================================
// GET STUDENT DASHBOARD DATA
// ==========================================
router.get('/dashboard', authenticate, verifyStudentPortalAccess, async (req, res) => {
  try {
    const student = req.student;

    // Get guardian information
    const studentGuardian = await StudentGuardian.findOne({ 
      studentId: student._id 
    }).populate('guardianId');

    const guardian = studentGuardian?.guardianId || null;

    // Get attendance summary (current month)
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const attendanceRecords = await Attendance.find({
      studentId: student._id,
      date: { $gte: startOfMonth, $lte: endOfMonth },
      deletedAt: null
    });

    const attendanceSummary = {
      total: attendanceRecords.length,
      present: attendanceRecords.filter(r => r.status === 'Present').length,
      absent: attendanceRecords.filter(r => r.status === 'Absent').length,
      late: attendanceRecords.filter(r => r.status === 'Late').length,
      percentage: 0
    };

    attendanceSummary.percentage = attendanceSummary.total > 0
      ? Math.round((attendanceSummary.present / attendanceSummary.total) * 100)
      : 0;

    // Get latest homework (limit 5)
    const latestHomework = await Homework.find({
      sectionId: student.sectionId,
      deletedAt: null
    })
      .populate('subjectId', 'name')
      .populate('createdBy', 'firstName lastName')
      .sort({ assignedDate: -1 })
      .limit(5);

    // Get latest notices (limit 5)
    const latestNotices = await Notice.find(getStudentNoticeQuery(student))
      .populate('createdBy', 'firstName lastName')
      .sort({ publishDate: -1 })
      .limit(5);

    // Populate student references
    const populatedStudent = await Student.findById(student._id)
      .populate('classId', 'name')
      .populate('sectionId', 'name')
      .populate('academicYearId', 'name startDate endDate');

    res.json({
      student: {
        id: populatedStudent._id,
        studentId: populatedStudent.studentId,
        firstName: populatedStudent.firstName,
        lastName: populatedStudent.lastName,
        dateOfBirth: populatedStudent.dateOfBirth,
        gender: populatedStudent.gender,
        bloodGroup: populatedStudent.bloodGroup,
        class: populatedStudent.classId,
        section: populatedStudent.sectionId,
        rollNumber: populatedStudent.rollNumber,
        academicYear: populatedStudent.academicYearId,
        phone: populatedStudent.phone,
        email: populatedStudent.email,
        status: populatedStudent.status
      },
      guardian: guardian ? {
        name: `${guardian.firstName} ${guardian.lastName}`,
        email: guardian.email,
        phone: guardian.phone,
        relationship: guardian.relationship
      } : null,
      attendanceSummary,
      latestHomework,
      latestNotices
    });

  } catch (error) {
    console.error('Dashboard fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard data' });
  }
});

// ==========================================
// GET STUDENT PROFILE
// ==========================================
router.get('/profile', authenticate, verifyStudentPortalAccess, async (req, res) => {
  try {
    const student = await Student.findById(req.student._id)
      .populate('classId')
      .populate('sectionId')
      .populate('academicYearId');

    // Get all guardians
    const studentGuardians = await StudentGuardian.find({ 
      studentId: student._id 
    }).populate('guardianId');

    const guardians = studentGuardians.map(sg => ({
      id: sg.guardianId._id,
      name: `${sg.guardianId.firstName} ${sg.guardianId.lastName}`,
      relationship: sg.guardianId.relationship,
      phone: sg.guardianId.phone,
      email: sg.guardianId.email,
      occupation: sg.guardianId.occupation,
      isPrimary: sg.isPrimary
    }));

    res.json({
      student,
      guardians
    });

  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

// ==========================================
// GET STUDENT ATTENDANCE
// ==========================================
router.get('/attendance', authenticate, verifyStudentPortalAccess, async (req, res) => {
  try {
    const { month, year } = req.query;

    const query = {
      studentId: req.student._id,
      deletedAt: null
    };

    if (month && year) {
      const startDate = new Date(parseInt(year), parseInt(month) - 1, 1);
      const endDate = new Date(parseInt(year), parseInt(month), 0);
      query.date = { $gte: startDate, $lte: endDate };
    }

    const attendance = await Attendance.find(query)
      .populate('sectionId', 'name')
      .sort({ date: -1 });

    // Calculate summary
    const summary = {
      total: attendance.length,
      present: attendance.filter(r => r.status === 'Present').length,
      absent: attendance.filter(r => r.status === 'Absent').length,
      late: attendance.filter(r => r.status === 'Late').length,
      halfDay: attendance.filter(r => r.status === 'HalfDay').length,
      leave: attendance.filter(r => r.status === 'Leave').length,
      percentage: 0
    };

    summary.percentage = summary.total > 0
      ? Math.round((summary.present / summary.total) * 100)
      : 0;

    res.json({
      attendance,
      summary
    });

  } catch (error) {
    console.error('Attendance fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch attendance' });
  }
});

// ==========================================
// GET STUDENT MARKS
// ==========================================
router.get('/marks', authenticate, verifyStudentPortalAccess, async (req, res) => {
  try {
    const marks = await Marks.find({
      studentId: req.student._id,
      isFinalized: true,
      deletedAt: null
    })
      .populate('examId', 'name startDate')
      .populate('subjectId', 'name code maxMarks')
      .sort({ createdAt: -1 });

    res.json(marks);

  } catch (error) {
    console.error('Marks fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch marks' });
  }
});

// ==========================================
// GET HOMEWORK
// ==========================================
router.get('/homework', authenticate, verifyStudentPortalAccess, async (req, res) => {
  try {
    const query = {
      sectionId: req.student.sectionId,
      deletedAt: null
    };

    const homework = await Homework.find(query)
      .populate('subjectId', 'name code')
      .populate('createdBy', 'firstName lastName')
      .sort({ assignedDate: -1 });

    res.json(homework);

  } catch (error) {
    console.error('Homework fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch homework' });
  }
});

// ==========================================
// GET NOTICES
// ==========================================
router.get('/notices', authenticate, verifyStudentPortalAccess, async (req, res) => {
  try {
    const notices = await Notice.find(getStudentNoticeQuery(req.student))
      .populate('createdBy', 'firstName lastName')
      .sort({ publishDate: -1 });

    res.json(notices);

  } catch (error) {
    console.error('Notices fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch notices' });
  }
});

// ==========================================
// GET TIMETABLE
// ==========================================
router.get('/timetable', authenticate, verifyStudentPortalAccess, async (req, res) => {
  try {
    const section = await Section.findOne({
      _id: req.student.sectionId,
      deletedAt: null
    }).populate('classId', 'name').lean();

    const slots = await Slot.find({ sectionId: req.student.sectionId })
      .populate('teacherId', 'firstName lastName')
      .sort({ day: 1, period: 1 })
      .lean();

    const teacherIds = slots.map((slot) => slot.teacherId?._id).filter(Boolean);
    const profiles = await Profile.find({ userId: { $in: teacherIds } })
      .select('userId subject')
      .lean();
    const subjectsByTeacher = new Map(
      profiles.map((profile) => [String(profile.userId), profile.subject])
    );

    res.json({
      className: section?.classId?.name || 'Class',
      sectionName: section?.name || 'Section',
      slots: slots.map((slot) => ({
        ...slot,
        subject: subjectsByTeacher.get(String(slot.teacherId?._id)) || 'Subject not set'
      }))
    })

  } catch (error) {
    console.error('Timetable fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch timetable' });
  }
});

module.exports = router;
