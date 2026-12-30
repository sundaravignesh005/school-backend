# School ERP Backend - Express.js

✅ Converted from NestJS to pure Node.js + Express
✅ **NEW:** Combined Student-Parent Login System with Automatic Email Delivery

## 🚀 Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
Make sure `.env` file exists with:
```env
NODE_ENV=development
PORT=3000
MONGODB_URI=mongodb://localhost:27017/school-erp
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_REFRESH_SECRET=your-super-secret-refresh-key-change-this-in-production

# 🆕 SMTP Email Configuration (Required for Student-Parent Login)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-google-app-password
EMAIL_FROM=noreply@yourschool.com
SCHOOL_NAME=Your School Name
```

**📧 For Gmail SMTP:**
1. Enable 2-Step Verification
2. Generate App Password: https://myaccount.google.com/apppasswords
3. Use App Password in `EMAIL_PASSWORD`

See `SETUP_GUIDE.md` for detailed SMTP configuration.

### 3. Start MongoDB
Make sure MongoDB is running on localhost:27017

### 4. Seed Database
```bash
npm run seed
```

### 5. Start Server
```bash
# Production
npm start

# Development (with auto-reload)
npm run dev
```

Server runs on: **http://localhost:3000**

## 📋 Default Login Credentials

After running seed:

| Role | Email | Password |
|------|-------|----------|
| Super Admin | admin@school.com | password123 |
| Principal | principal@school.com | password123 |
| Teacher 1 | teacher1@school.com | password123 |
| Teacher 2 | teacher2@school.com | password123 |
| Front Office | frontoffice@school.com | password123 |
| Parent | parent@example.com | password123 |
| Student | student@example.com | password123 |

## 🔑 API Endpoints

### 🆕 Combined Student-Parent Portal (NEW!)
**Single account for student and parent with automatic email delivery**

- `GET /api/v1/portal/dashboard` - Student dashboard with overview
- `GET /api/v1/portal/profile` - Student and guardian profiles
- `GET /api/v1/portal/attendance` - Monthly attendance records
- `GET /api/v1/portal/marks` - Examination marks (finalized only)
- `GET /api/v1/portal/homework` - Homework assignments
- `GET /api/v1/portal/notices` - School notices
- `GET /api/v1/portal/timetable` - Class timetable

**Key Features:**
- ✅ ONE account per student (not separate Student and Parent accounts)
- ✅ Auto-sends credentials to parent's email on student registration
- ✅ Read-only access for parents
- ✅ Secure backend permission enforcement

📚 **Full Documentation:** See `STUDENT_PARENT_LOGIN_IMPLEMENTATION.md`
🚀 **Quick Start:** See `QUICK_START.md`

### Authentication
- `POST /api/auth/login` - Login (all roles)
- `POST /api/auth/refresh` - Refresh access token
- `POST /api/auth/logout` - Logout

### Users
- `GET /api/users` - Get all users (Admin/Principal)
- `POST /api/users` - Create user (Admin only)
- `GET /api/users/:id` - Get user by ID
- `PUT /api/users/:id` - Update user (Admin only)
- `DELETE /api/users/:id` - Delete user (Admin only)

### Students
- `GET /api/students` - Get all students
- `POST /api/students` - Create student **🆕 Now creates combined Student-Parent account & sends email**
- `POST /api/students/:id/resend-credentials` - 🆕 Resend login credentials to parent
- `GET /api/students/:id` - Get student by ID
- `PUT /api/students/:id` - Update student
- `DELETE /api/students/:id` - Delete student (Admin/Principal)

### Classes
- `GET /api/classes` - Get all classes
- `POST /api/classes` - Create class (Admin/Principal)
- `GET /api/classes/:id` - Get class by ID
- `PUT /api/classes/:id` - Update class
- `DELETE /api/classes/:id` - Delete class (Admin only)

### Sections
- `GET /api/sections` - Get all sections
- `GET /api/sections/class/:classId` - Get sections by class
- `POST /api/sections` - Create section (Admin/Principal)
- `GET /api/sections/:id` - Get section by ID
- `PUT /api/sections/:id` - Update section
- `DELETE /api/sections/:id` - Delete section

### Academic Years
- `GET /api/academic-years` - Get all academic years
- `GET /api/academic-years/current` - Get current academic year
- `POST /api/academic-years` - Create academic year (Admin only)
- `PATCH /api/academic-years/:id/set-current` - Set as current

### Guardians
- `GET /api/guardians` - Get all guardians (Admin/Principal/FrontOffice)
- `POST /api/guardians` - Create guardian
- `POST /api/guardians/link` - Link guardian to student
- `GET /api/guardians/student/:studentId` - Get guardians by student

## 🧪 Testing with Postman

### 1. Login
```http
POST http://localhost:3000/api/auth/login
Content-Type: application/json

{
  "email": "admin@school.com",
  "password": "password123"
}
```

Copy the `accessToken` from response.

### 2. Add Authorization Header
For all protected routes:
```
Authorization: Bearer YOUR_ACCESS_TOKEN_HERE
```

### 3. Create a Student
**🆕 Enhanced: Now includes parent information and creates combined account**

```http
POST http://localhost:3000/api/students
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json

{
  "firstName": "Ajay",
  "lastName": "Kumar",
  "dateOfBirth": "2012-06-15",
  "gender": "Male",
  "bloodGroup": "O+",
  "academicYearId": "ACADEMIC_YEAR_ID",
  "classId": "CLASS_ID",
  "sectionId": "SECTION_ID",
  "addressLine1": "123 Street",
  "city": "Chennai",
  "state": "Tamil Nadu",
  "pincode": "600001",
  "phone": "9876543210",
  
  "parentFirstName": "Ramesh",
  "parentLastName": "Kumar",
  "parentEmail": "ramesh.kumar@example.com",
  "parentPhone": "9876543211",
  "parentRelationship": "Father"
}
```

**What happens:**
1. ✅ Student record created
2. ✅ Guardian record created
3. ✅ ONE User account created (linked to student)
4. ✅ Credentials emailed to `parentEmail`
5. ✅ Parent can login and view student data

**Response includes:**
- Student details
- Guardian details
- User account info
- Email delivery status

### 4. Test Parent Login

Parent receives email with credentials. They can then:

```http
POST http://localhost:3000/api/auth/login
Content-Type: application/json

{
  "email": "ramesh.kumar@example.com",
  "password": "password-from-email"
}
```

Then access portal:
```http
GET http://localhost:3000/api/portal/dashboard
Authorization: Bearer PARENT_TOKEN
```

## 🏗️ Project Structure

```
backend/
├── src/
│   ├── models/              # Mongoose models
│   │   ├── User.js
│   │   ├── Role.js
│   │   ├── Student.js
│   │   ├── Class.js
│   │   ├── Section.js
│   │   ├── Guardian.js
│   │   ├── StudentGuardian.js
│   │   └── AcademicYear.js
│   ├── routes/              # Express routes
│   │   ├── auth.routes.js
│   │   ├── user.routes.js
│   │   ├── student.routes.js
│   │   ├── class.routes.js
│   │   ├── section.routes.js
│   │   ├── guardian.routes.js
│   │   └── academic-year.routes.js
│   ├── middleware/          # Middleware
│   │   └── auth.js
│   ├── seeds/               # Database seeding
│   │   └── seed.js
│   └── modules/             # Old NestJS files (can be deleted)
├── server.js                # Express app entry point
├── package.json
├── .env
└── README.md
```

## ✅ Working Features

✅ All login types working (Admin, Teacher, Student, Parent)
✅ **🆕 Combined Student-Parent Login with automatic email delivery**
✅ **🆕 Read-only portal for parents to view student data**
✅ **🆕 Secure permission enforcement at API level**
✅ User management (CRUD)
✅ Student management (CRUD) with auto ID generation
✅ Class management (CRUD)
✅ Section management (CRUD)
✅ Guardian management with student linking
✅ Academic year management
✅ JWT authentication with refresh tokens
✅ Role-based authorization
✅ Soft delete (data never permanently deleted)
✅ SMTP email service for credential delivery

## 🔧 Key Changes from NestJS

| Feature | NestJS | Express |
|---------|--------|---------|
| Decorators | @Controller, @Injectable | router.get(), router.post() |
| Validation | class-validator | express-validator |
| DI | @Inject() | require() |
| Password | bcrypt | bcryptjs |
| Config | @nestjs/config | dotenv |

## 🛠️ Tech Stack

- **Node.js** - Runtime
- **Express.js** - Web framework
- **MongoDB** - Database
- **Mongoose** - ODM
- **JWT** - Authentication
- **bcryptjs** - Password hashing
- **express-validator** - Input validation
- **nodemailer** - 🆕 SMTP email sending

## 📚 Documentation

### Complete Implementation Docs
- **`QUICK_START.md`** - Get started in 5 minutes
- **`SETUP_GUIDE.md`** - Detailed setup and deployment
- **`STUDENT_PARENT_LOGIN_IMPLEMENTATION.md`** - Complete technical documentation
- **`IMPLEMENTATION_SUMMARY.md`** - Feature overview
- **`CHANGELOG.md`** - Version history
- **`test-student-registration.http`** - API testing examples

### Quick Links
- 🚀 [Quick Start Guide](QUICK_START.md)
- 📖 [Complete Setup Guide](SETUP_GUIDE.md)
- 🔧 [Technical Documentation](STUDENT_PARENT_LOGIN_IMPLEMENTATION.md)

## 📝 Notes

- All passwords hashed with bcrypt (cost factor 12)
- Soft delete used (deletedAt field)
- Access tokens expire in 15 minutes
- Refresh tokens expire in 7 days
- Student IDs auto-generated: SCH-YEAR-SEQUENCE
- All dates stored in ISO format
- Old NestJS files in `src/modules/` can be safely deleted

## 🗑️ Cleanup (Optional)

You can delete these old NestJS files:
```bash
rm -rf src/modules/
rm -rf dist/
rm -rf test/
rm nest-cli.json
rm tsconfig.json
rm tsconfig.build.json
rm vitest.config.ts
rm vitest.config.e2e.ts
```
