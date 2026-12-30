export default () => ({
  port: parseInt(process.env.PORT || '3000', 10),
  apiPrefix: process.env.API_PREFIX || 'api/v1',
  nodeEnv: process.env.NODE_ENV || 'development',
  
  school: {
    name: process.env.SCHOOL_NAME || 'Demo School',
    studentIdFormat: process.env.STUDENT_ID_FORMAT || 'SCH-{YEAR}-{SEQUENCE}',
  },
});
