const nodemailer = require('nodemailer');

class EmailUtil {
  static transporter = null;

 
static async initialize() {
  if (this.transporter) {
    return this.transporter;
  }

  const emailUser = process.env.EMAIL_USER;
  const emailPassword = process.env.EMAIL_PASSWORD?.replace(/\s+/g, '');

  // Validate credentials
  if (!emailUser || !emailPassword) {
    console.error('❌ SMTP credentials missing:', {
      EMAIL_USER: !!emailUser,
      EMAIL_PASSWORD: !!emailPassword,
    });
    return null;
  }

  const config = {
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: Number(process.env.EMAIL_PORT || 587),
    secure: Number(process.env.EMAIL_PORT || 587) === 465,
    auth: {
      user: emailUser,
      pass: emailPassword,
    },
  };

  this.transporter = nodemailer.createTransport(config);

  try {
    await this.transporter.verify();
    console.log('✅ Email transporter is ready');
    return this.transporter;
  } catch (error) {
    console.error('❌ SMTP verification failed:', error.message);
    this.transporter = null;
    return null;
  }
}

  static async sendStudentCredentials(options) {
    const {
      parentEmail,
      parentName,
      studentName,
      studentId,
      className,
      sectionName,
      loginEmail,
      temporaryPassword
    } = options;

    const schoolName = process.env.SCHOOL_NAME || 'School';
    const schoolEmail = process.env.EMAIL_FROM || process.env.EMAIL_USER;

    const subject = `Your Student Portal Login Credentials - ${schoolName}`;

    const htmlBody = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body {
      font-family: Arial, sans-serif;
      line-height: 1.6;
      color: #333;
    }
    .container {
      max-width: 600px;
      margin: 0 auto;
      padding: 20px;
      background-color: #f9f9f9;
    }
    .header {
      background-color: #2563eb;
      color: white;
      padding: 20px;
      text-align: center;
      border-radius: 5px 5px 0 0;
    }
    .content {
      background-color: white;
      padding: 30px;
      border-radius: 0 0 5px 5px;
    }
    .info-box {
      background-color: #f0f7ff;
      border-left: 4px solid #2563eb;
      padding: 15px;
      margin: 20px 0;
    }
    .credentials {
      background-color: #fff9e6;
      border: 2px solid #ffc107;
      padding: 15px;
      margin: 20px 0;
      border-radius: 5px;
    }
    .footer {
      margin-top: 20px;
      padding-top: 20px;
      border-top: 1px solid #ddd;
      font-size: 12px;
      color: #666;
    }
    strong {
      color: #2563eb;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h2>${schoolName}</h2>
      <p>Student Portal Access</p>
    </div>
    <div class="content">
      <p>Dear <strong>${parentName}</strong>,</p>
      
      <p>Your child's Student Portal account has been successfully created.</p>
      
      <div class="info-box">
        <h3>Student Information:</h3>
        <p><strong>Student Name:</strong> ${studentName}</p>
        <p><strong>Student ID:</strong> ${studentId}</p>
        <p><strong>Class:</strong> ${className}</p>
        <p><strong>Section:</strong> ${sectionName}</p>
      </div>
      
      <div class="credentials">
        <h3>⚠️ Login Credentials:</h3>
        <p><strong>Login Email:</strong> ${loginEmail}</p>
        <p><strong>Temporary Password:</strong> ${temporaryPassword}</p>
        <p style="color: #d32f2f; margin-top: 10px;"><strong>Important:</strong> Please change your password immediately after first login.</p>
      </div>
      
      <p>You can use these credentials to view your child's:</p>
      <ul>
        <li>✓ Attendance Records</li>
        <li>✓ Examination Marks</li>
        <li>✓ Homework Assignments</li>
        <li>✓ School Notices</li>
        <li>✓ Class Timetable</li>
        <li>✓ Academic Information</li>
      </ul>
      
      <p><strong>Portal Access:</strong> Log in to the School ERP portal using the credentials provided above.</p>
      
      <div class="footer">
        <p>Regards,<br><strong>${schoolName} Administration</strong></p>
        <p style="color: #999; font-size: 11px;">This is an automated email. Please do not reply to this message.</p>
      </div>
    </div>
  </div>
</body>
</html>
    `;

    const textBody = `
Dear ${parentName},

Your child's Student Portal account has been successfully created.

Student Information:
- Student Name: ${studentName}
- Student ID: ${studentId}
- Class: ${className}
- Section: ${sectionName}

Login Credentials:
- Login Email: ${loginEmail}
- Temporary Password: ${temporaryPassword}

IMPORTANT: Please change your password immediately after first login.

You can use these credentials to view your child's:
- Attendance Records
- Examination Marks
- Homework Assignments
- School Notices
- Class Timetable
- Academic Information

Regards,
${schoolName} Administration
    `;

    try {
      const transporter = await this.initialize();

      if (!transporter) {
        throw new Error('Email transporter not configured');
      }

      const info = await transporter.sendMail({
        from: `"${schoolName}" <${schoolEmail}>`,
        to: parentEmail,
        subject: subject,
        text: textBody,
        html: htmlBody
      });

      console.log('✅ Email sent successfully:', info.messageId);
      return { success: true, messageId: info.messageId };

    } catch (error) {
      console.error('❌ Email send error:', error);
      return { success: false, error: error.message };
    }
  }

  static generateTemporaryPassword(length = 10) {
    const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const lowercase = 'abcdefghijklmnopqrstuvwxyz';
    const numbers = '0123456789';
    const special = '@#$%';
    
    const all = uppercase + lowercase + numbers + special;
    
    let password = '';
    password += uppercase[Math.floor(Math.random() * uppercase.length)];
    password += lowercase[Math.floor(Math.random() * lowercase.length)];
    password += numbers[Math.floor(Math.random() * numbers.length)];
    password += special[Math.floor(Math.random() * special.length)];
    
    for (let i = password.length; i < length; i++) {
      password += all[Math.floor(Math.random() * all.length)];
    }
    
    return password.split('').sort(() => Math.random() - 0.5).join('');
  }

  static async resendCredentials(options) {
    return await this.sendStudentCredentials(options);
  }
}

module.exports = EmailUtil;
