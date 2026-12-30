/**
 * Implementation Verification Script
 * Run this to verify the Combined Student-Parent Login System is properly set up
 */

const fs = require('fs');
const path = require('path');

console.log('🔍 Verifying Combined Student-Parent Login Implementation...\n');

let errors = 0;
let warnings = 0;
let success = 0;

// Check 1: Verify nodemailer is installed
console.log('1. Checking nodemailer installation...');
try {
  require('nodemailer');
  console.log('   ✅ nodemailer is installed\n');
  success++;
} catch (e) {
  console.log('   ❌ nodemailer is NOT installed');
  console.log('   Run: npm install nodemailer\n');
  errors++;
}

// Check 2: Verify email utility exists
console.log('2. Checking email utility...');
const emailUtilPath = path.join(__dirname, 'src/utils/email.util.js');
if (fs.existsSync(emailUtilPath)) {
  console.log('   ✅ src/utils/email.util.js exists\n');
  success++;
} else {
  console.log('   ❌ src/utils/email.util.js NOT found\n');
  errors++;
}

// Check 3: Verify portal routes exist
console.log('3. Checking portal routes...');
const portalRoutesPath = path.join(__dirname, 'src/modules/portal/portal.routes.js');
if (fs.existsSync(portalRoutesPath)) {
  console.log('   ✅ src/modules/portal/portal.routes.js exists\n');
  success++;
} else {
  console.log('   ❌ src/modules/portal/portal.routes.js NOT found\n');
  errors++;
}

// Check 4: Verify User model has studentId field
console.log('4. Checking User model modifications...');
const userModelPath = path.join(__dirname, 'src/modules/users/user.model.js');
if (fs.existsSync(userModelPath)) {
  const userModelContent = fs.readFileSync(userModelPath, 'utf8');
  if (userModelContent.includes('studentId') && userModelContent.includes('requirePasswordChange')) {
    console.log('   ✅ User model has studentId and requirePasswordChange fields\n');
    success++;
  } else {
    console.log('   ❌ User model missing required fields\n');
    errors++;
  }
} else {
  console.log('   ❌ User model file not found\n');
  errors++;
}

// Check 5: Verify student routes have been updated
console.log('5. Checking Student routes modifications...');
const studentRoutesPath = path.join(__dirname, 'src/modules/students/student.routes.js');
if (fs.existsSync(studentRoutesPath)) {
  const studentRoutesContent = fs.readFileSync(studentRoutesPath, 'utf8');
  if (
    studentRoutesContent.includes('parentFirstName') &&
    studentRoutesContent.includes('EmailUtil') &&
    studentRoutesContent.includes('resend-credentials')
  ) {
    console.log('   ✅ Student routes enhanced with parent account creation\n');
    success++;
  } else {
    console.log('   ⚠️  Student routes may not be fully updated\n');
    warnings++;
  }
} else {
  console.log('   ❌ Student routes file not found\n');
  errors++;
}

// Check 6: Verify server.js has portal routes registered
console.log('6. Checking server.js configuration...');
const serverPath = path.join(__dirname, 'server.js');
if (fs.existsSync(serverPath)) {
  const serverContent = fs.readFileSync(serverPath, 'utf8');
  if (serverContent.includes("require('./src/modules/portal/portal.routes')")) {
    console.log('   ✅ Portal routes registered in server.js\n');
    success++;
  } else {
    console.log('   ❌ Portal routes NOT registered in server.js\n');
    errors++;
  }
} else {
  console.log('   ❌ server.js not found\n');
  errors++;
}

// Check 7: Verify .env configuration
console.log('7. Checking environment configuration...');
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  const hasEmailHost = envContent.includes('EMAIL_HOST=');
  const hasEmailUser = envContent.includes('EMAIL_USER=');
  const hasEmailPassword = envContent.includes('EMAIL_PASSWORD=');
  const hasSchoolName = envContent.includes('SCHOOL_NAME=');
  
  if (hasEmailHost && hasEmailUser && hasEmailPassword) {
    console.log('   ✅ SMTP configuration found in .env\n');
    success++;
  } else {
    console.log('   ⚠️  SMTP configuration incomplete in .env');
    console.log('   Please configure EMAIL_HOST, EMAIL_USER, EMAIL_PASSWORD\n');
    warnings++;
  }
  
  if (!hasSchoolName) {
    console.log('   ⚠️  SCHOOL_NAME not configured in .env\n');
    warnings++;
  }
} else {
  console.log('   ⚠️  .env file not found');
  console.log('   Copy .env.example to .env and configure SMTP settings\n');
  warnings++;
}

// Check 8: Verify auth routes updated
console.log('8. Checking auth routes modifications...');
const authRoutesPath = path.join(__dirname, 'src/modules/auth/auth.routes.js');
if (fs.existsSync(authRoutesPath)) {
  const authRoutesContent = fs.readFileSync(authRoutesPath, 'utf8');
  if (authRoutesContent.includes('requirePasswordChange')) {
    console.log('   ✅ Auth routes include password change flag\n');
    success++;
  } else {
    console.log('   ⚠️  Auth routes may not include password change flag\n');
    warnings++;
  }
} else {
  console.log('   ❌ Auth routes file not found\n');
  errors++;
}

// Check 9: Verify documentation exists
console.log('9. Checking documentation...');
const docsExist = [
  'STUDENT_PARENT_LOGIN_IMPLEMENTATION.md',
  'SETUP_GUIDE.md',
  'test-student-registration.http'
].every(file => fs.existsSync(path.join(__dirname, file)));

if (docsExist) {
  console.log('   ✅ All documentation files present\n');
  success++;
} else {
  console.log('   ⚠️  Some documentation files missing\n');
  warnings++;
}

// Summary
console.log('═'.repeat(60));
console.log('VERIFICATION SUMMARY');
console.log('═'.repeat(60));
console.log(`✅ Success: ${success}`);
console.log(`⚠️  Warnings: ${warnings}`);
console.log(`❌ Errors: ${errors}`);
console.log('═'.repeat(60));

if (errors === 0 && warnings === 0) {
  console.log('\n🎉 Perfect! Implementation is complete and ready to use!');
  console.log('\nNext steps:');
  console.log('1. Configure SMTP settings in .env');
  console.log('2. Start the server: npm start');
  console.log('3. Test student registration with parent account');
  console.log('4. Check email delivery');
  console.log('5. Test parent login and portal access');
  console.log('\nSee SETUP_GUIDE.md for detailed instructions.');
} else if (errors === 0) {
  console.log('\n✅ Implementation complete with minor warnings!');
  console.log('\nAddress the warnings above, then:');
  console.log('1. Configure SMTP settings in .env');
  console.log('2. Start the server: npm start');
  console.log('3. Test the system');
} else {
  console.log('\n❌ Implementation has errors that need to be fixed!');
  console.log('\nPlease address the errors above before proceeding.');
  process.exit(1);
}

console.log('\n📚 Documentation:');
console.log('   - STUDENT_PARENT_LOGIN_IMPLEMENTATION.md');
console.log('   - SETUP_GUIDE.md');
console.log('   - test-student-registration.http\n');
