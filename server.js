require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

// Config
const appConfig = require('./src/config/app.config');
const dbConfig = require('./src/config/database.config');

// Middleware
const loggingMiddleware = require('./src/middleware/logging.middleware');
const errorHandler = require('./src/middleware/error-handler.middleware');

const app = express();

// Global Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(loggingMiddleware);

// Database Connection
mongoose
  .connect(dbConfig.uri, dbConfig.options)
  .then(() => console.log('✅ MongoDB Connected'))
  .catch((err) => console.error('❌ MongoDB Connection Error:', err));

// Routes with API prefix (using module structure)
const apiPrefix = `/${appConfig.apiPrefix}`;
app.use(`${apiPrefix}/auth`, require('./src/modules/auth/auth.routes'));
app.use(`${apiPrefix}/users`, require('./src/modules/users/user.routes'));
app.use(`${apiPrefix}/students`, require('./src/modules/students/student.routes'));
app.use(`${apiPrefix}/classes`, require('./src/modules/classes/class.routes'));
app.use(`${apiPrefix}/sections`, require('./src/modules/sections/section.routes'));
app.use(`${apiPrefix}/guardians`, require('./src/modules/guardians/guardian.routes'));
app.use(`${apiPrefix}/academic-years`, require('./src/modules/academic-years/academic-year.routes'));
app.use(`${apiPrefix}/attendance`, require('./src/modules/attendance/attendance.routes'));
app.use(`${apiPrefix}/notices`, require('./src/modules/notices/notice.routes'));
app.use(`${apiPrefix}/homework`, require('./src/modules/homework/homework.routes'));
app.use(`${apiPrefix}/subjects`, require('./src/modules/subjects/subject.routes'));
app.use(`${apiPrefix}/enquiries`, require('./src/modules/enquiries/enquiry.routes'));
app.use(`${apiPrefix}/applications`, require('./src/modules/applications/application.routes'));
app.use(`${apiPrefix}/exams`, require('./src/modules/exams/exam.routes'));
app.use(`${apiPrefix}/marks`, require('./src/modules/marks/marks.routes'));
app.use(`${apiPrefix}/fee-structures`, require('./src/modules/fee-structures/fee-structure.routes'));
app.use(`${apiPrefix}/payments`, require('./src/modules/payments/payment.routes'));
app.use(`${apiPrefix}/admissions`, require('./src/modules/admissions/admission.routes'));
app.use(`${apiPrefix}/timetable`, require('./src/modules/timetable/timetable.routes'));
app.use(`${apiPrefix}/notifications`, require('./src/modules/notifications/notification.routes'));
app.use(`${apiPrefix}/portal`, require('./src/modules/portal/portal.routes'));

// Health Check
app.get('/', (req, res) => {
  res.json({
    status: 'OK',
    message: 'School ERP API is running',
    health: '/health'
  });
});

app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Server is running',
    environment: appConfig.nodeEnv,
    school: appConfig.school.name
  });
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    path: req.url
  });
});

// Error Handler (must be last)
app.use(errorHandler);

const PORT = appConfig.port;
app.listen(PORT, () => {
  console.log(` Server running on port ${PORT}`);
  console.log(` School: ${appConfig.school.name}`);
  console.log(` Environment: ${appConfig.nodeEnv}`);
});
