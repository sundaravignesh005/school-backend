const Notification = require('./notification.model');
const User = require('../users/user.model');
const Role = require('../users/role.model');

// Role-name -> notification recipients mapping used across the app
const ROLE_GROUPS = {
  // Everyone with a portal account
  ALL: ['SuperAdmin', 'Principal', 'Teacher', 'FrontOffice', 'Accounts', 'ExamCell', 'Parent', 'Student'],
  STAFF: ['SuperAdmin', 'Principal', 'Teacher', 'FrontOffice', 'Accounts', 'ExamCell'],
  ADMINS: ['SuperAdmin', 'Principal'],
  FRONT_OFFICE: ['SuperAdmin', 'Principal', 'FrontOffice'],
  ACCOUNTS: ['SuperAdmin', 'Principal', 'Accounts'],
};

/**
 * Create notifications for every active user whose role name is in `roleNames`.
 * Fire-and-forget safe: never throws to the caller.
 */
async function notifyRoles(roleNames, { type = 'General', title, message, link, excludeUserId } = {}) {
  try {
    if (!title) return;

    const roles = await Role.find({ name: { $in: roleNames } }).select('_id');
    if (roles.length === 0) return;

    const userQuery = {
      roleId: { $in: roles.map(r => r._id) },
      isActive: true,
      deletedAt: null
    };
    if (excludeUserId) userQuery._id = { $ne: excludeUserId };

    const users = await User.find(userQuery).select('_id');

    if (users.length === 0) return;

    await Notification.insertMany(users.map(u => ({
      userId: u._id,
      type,
      title,
      message,
      link
    })));
  } catch (err) {
    console.error('notifyRoles error:', err.message);
  }
}

/** Notify a single user directly. */
async function notifyUser(userId, { type = 'General', title, message, link } = {}) {
  try {
    if (!userId || !title) return;
    await Notification.create({ userId, type, title, message, link });
  } catch (err) {
    console.error('notifyUser error:', err.message);
  }
}

module.exports = { notifyRoles, notifyUser, ROLE_GROUPS };
