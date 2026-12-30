require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../modules/users/user.model');
const Role = require('../modules/users/role.model');
const Class = require('../modules/classes/class.model');
const Section = require('../modules/sections/section.model');
const Student = require('../modules/students/student.model');
const Guardian = require('../modules/guardians/guardian.model');
const StudentGuardian = require('../modules/guardians/student-guardian.model');
const AcademicYear = require('../modules/academic-years/academic-year.model');

async function seed() {
  try {
    // Connect to database
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    // Clear existing data
    await User.deleteMany({});
    await Role.deleteMany({});
    await Class.deleteMany({});
    await Section.deleteMany({});
    await Student.deleteMany({});
    await Guardian.deleteMany({});
    await StudentGuardian.deleteMany({});
    await AcademicYear.deleteMany({});
    console.log('🗑️  Cleared existing data');

    // Create Roles
    const superAdminRole = await Role.create({
      name: 'SuperAdmin',
      description: 'System administrator with full access',
      permissions: ['*']
    });

    const principalRole = await Role.create({
      name: 'Principal',
      description: 'School principal',
      permissions: ['manage_students', 'manage_staff', 'view_reports']
    });

    const teacherRole = await Role.create({
      name: 'Teacher',
      description: 'Teaching staff',
      permissions: ['view_students', 'mark_attendance', 'enter_marks']
    });

    const frontOfficeRole = await Role.create({
      name: 'FrontOffice',
      description: 'Front office staff',
      permissions: ['manage_enquiries', 'manage_admissions']
    });

    const accountsRole = await Role.create({
      name: 'Accounts',
      description: 'Accounts department',
      permissions: ['manage_fees', 'collect_payment']
    });

    const examCellRole = await Role.create({
      name: 'ExamCell',
      description: 'Exam cell staff',
      permissions: ['manage_exams', 'publish_results']
    });

    const parentRole = await Role.create({
      name: 'Parent',
      description: 'Parent/Guardian',
      permissions: ['view_own_children']
    });

    const studentRole = await Role.create({
      name: 'Student',
      description: 'Student',
      permissions: ['view_own_data']
    });

    console.log('✅ Created roles');

    // Create Users
    const passwordHash = await bcrypt.hash('password123', 12);

    const admin = await User.create({
      email: 'admin@school.com',
      passwordHash,
      firstName: 'Super',
      lastName: 'Admin',
      roleId: superAdminRole._id,
      isActive: true
    });

    const principal = await User.create({
      email: 'principal@school.com',
      passwordHash,
      firstName: 'Principal',
      lastName: 'Kumar',
      roleId: principalRole._id,
      isActive: true
    });

    const teacher1 = await User.create({
      email: 'teacher1@school.com',
      passwordHash,
      firstName: 'Teacher',
      lastName: 'Ravi',
      roleId: teacherRole._id,
      isActive: true
    });

    const teacher2 = await User.create({
      email: 'teacher2@school.com',
      passwordHash,
      firstName: 'Teacher',
      lastName: 'Priya',
      roleId: teacherRole._id,
      isActive: true
    });

    const frontOffice = await User.create({
      email: 'frontoffice@school.com',
      passwordHash,
      firstName: 'Front',
      lastName: 'Office',
      roleId: frontOfficeRole._id,
      isActive: true
    });

    const parent = await User.create({
      email: 'parent@example.com',
      passwordHash,
      firstName: 'Parent',
      lastName: 'Murugan',
      roleId: parentRole._id,
      isActive: true
    });

    const student = await User.create({
      email: 'student@example.com',
      passwordHash,
      firstName: 'Student',
      lastName: 'Raja',
      roleId: studentRole._id,
      isActive: true
    });

    console.log('✅ Created users');

    // Create Academic Year
    const academicYear = await AcademicYear.create({
      name: '2024-2025',
      startDate: new Date('2024-06-01'),
      endDate: new Date('2025-05-31'),
      isCurrent: true
    });

    console.log('✅ Created academic year');

    // Create Classes
    const classes = [];
    for (let i = 1; i <= 12; i++) {
      const cls = await Class.create({
        name: `Class ${i}`,
        displayOrder: i
      });
      classes.push(cls);
    }

    console.log('✅ Created 12 classes');

    // Create Sections for first 3 classes
    const sections = [];
    for (let i = 0; i < 3; i++) {
      const sectionA = await Section.create({
        name: 'A',
        classId: classes[i]._id,
        capacity: 40,
        currentEnrollment: 0
      });

      const sectionB = await Section.create({
        name: 'B',
        classId: classes[i]._id,
        capacity: 40,
        currentEnrollment: 0
      });

      sections.push(sectionA, sectionB);
    }

    console.log('✅ Created sections');

    // Create Guardians
    const guardian1 = await Guardian.create({
      firstName: 'Father',
      lastName: 'Kumar',
      relationship: 'Father',
      phone: '9876543210',
      email: 'father.kumar@example.com',
      occupation: 'Business',
      addressLine1: '123 Main Street',
      city: 'Chennai',
      state: 'Tamil Nadu',
      pincode: '600001'
    });

    const guardian2 = await Guardian.create({
      firstName: 'Mother',
      lastName: 'Devi',
      relationship: 'Mother',
      phone: '9876543211',
      email: 'mother.devi@example.com',
      occupation: 'Teacher',
      addressLine1: '456 Park Road',
      city: 'Chennai',
      state: 'Tamil Nadu',
      pincode: '600002'
    });

    console.log('✅ Created guardians');

    // Create Students
    const student1 = await Student.create({
      studentId: 'SCH-2024-0001',
      firstName: 'Kumar',
      lastName: 'Raj',
      dateOfBirth: new Date('2012-05-15'),
      gender: 'Male',
      bloodGroup: 'O+',
      religion: 'Hindu',
      nationality: 'Indian',
      admissionDate: new Date('2024-06-01'),
      academicYearId: academicYear._id,
      classId: classes[0]._id,
      sectionId: sections[0]._id,
      rollNumber: '1',
      status: 'Active',
      addressLine1: '123 Main Street',
      city: 'Chennai',
      state: 'Tamil Nadu',
      pincode: '600001',
      phone: '9876543210',
      createdBy: admin._id
    });

    const student2 = await Student.create({
      studentId: 'SCH-2024-0002',
      firstName: 'Priya',
      lastName: 'Devi',
      dateOfBirth: new Date('2012-08-20'),
      gender: 'Female',
      bloodGroup: 'A+',
      religion: 'Hindu',
      nationality: 'Indian',
      admissionDate: new Date('2024-06-01'),
      academicYearId: academicYear._id,
      classId: classes[0]._id,
      sectionId: sections[0]._id,
      rollNumber: '2',
      status: 'Active',
      addressLine1: '456 Park Road',
      city: 'Chennai',
      state: 'Tamil Nadu',
      pincode: '600002',
      phone: '9876543211',
      createdBy: admin._id
    });

    const student3 = await Student.create({
      studentId: 'SCH-2024-0003',
      firstName: 'Arjun',
      lastName: 'Kumar',
      dateOfBirth: new Date('2011-03-10'),
      gender: 'Male',
      bloodGroup: 'B+',
      religion: 'Hindu',
      nationality: 'Indian',
      admissionDate: new Date('2024-06-01'),
      academicYearId: academicYear._id,
      classId: classes[1]._id,
      sectionId: sections[2]._id,
      rollNumber: '1',
      status: 'Active',
      addressLine1: '789 Lake View',
      city: 'Chennai',
      state: 'Tamil Nadu',
      pincode: '600003',
      phone: '9876543212',
      createdBy: admin._id
    });

    console.log('✅ Created students');

    // Link Guardians to Students
    await StudentGuardian.create({
      studentId: student1._id,
      guardianId: guardian1._id,
      isPrimary: true
    });

    await StudentGuardian.create({
      studentId: student2._id,
      guardianId: guardian2._id,
      isPrimary: true
    });

    console.log('✅ Linked guardians to students');

    console.log('\n📋 Summary:');
    console.log('='.repeat(60));
    console.log('Users created:');
    console.log('  Admin:       admin@school.com / password123');
    console.log('  Principal:   principal@school.com / password123');
    console.log('  Teacher1:    teacher1@school.com / password123');
    console.log('  Teacher2:    teacher2@school.com / password123');
    console.log('  FrontOffice: frontoffice@school.com / password123');
    console.log('  Parent:      parent@example.com / password123');
    console.log('  Student:     student@example.com / password123');
    console.log('\nAcademic Year: 2024-2025');
    console.log('Classes: 1 to 12');
    console.log('Sections: A, B for Classes 1-3');
    console.log('Students: 3 sample students');
    console.log('Guardians: 2 guardians linked to students');
    console.log('='.repeat(60));

    mongoose.connection.close();
    console.log('\n✅ Seeding completed successfully!');
  } catch (error) {
    console.error('❌ Seeding error:', error);
    process.exit(1);
  }
}

seed();
