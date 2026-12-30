export default () => ({
  uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/school-erp?replicaSet=rs0',
  uriTest: process.env.MONGODB_URI_TEST,
});
