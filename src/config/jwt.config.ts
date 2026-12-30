export default () => ({
  secret: process.env.JWT_SECRET || 'change-this-secret-key',
  accessExpiry: process.env.JWT_ACCESS_EXPIRY || '15m',
  refreshSecret: process.env.JWT_REFRESH_SECRET || 'change-this-refresh-secret',
  refreshExpiry: process.env.JWT_REFRESH_EXPIRY || '7d',
});
