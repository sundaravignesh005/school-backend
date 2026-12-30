const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const User = require('../users/user.model');
const Role = require('../users/role.model');
const Section = require('../sections/section.model');
const Student = require('../students/student.model');
const { Profile, Incharge, Slot } = require('./timetable.model');
const { authenticate, authorize } = require('../../middleware/auth');

const router = express.Router();
const admin = [authenticate, authorize('SuperAdmin', 'Principal')];
const DAYS = 6, PERIODS = 8;
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => {
  console.error(e);
  res.status(e.code === 11000 ? 400 : 500).json({ error: e.code === 11000 ? 'Already assigned (teacher is busy or is class teacher elsewhere)' : 'Request failed' });
});
const newPassword = () => crypto.randomBytes(6).toString('base64url');

async function teachers() {
  const role = await Role.findOne({ name: 'Teacher' });
  const users = await User.find({ roleId: role?._id, deletedAt: null, isActive: true }).select('firstName lastName email').sort({ firstName: 1 }).lean();
  const profiles = await Profile.find().lean();
  return users.map((u) => ({ ...u, subject: profiles.find((p) => String(p.userId) === String(u._id))?.subject || '' }));
}

router.get('/teachers', ...admin, wrap(async (req, res) => res.json(await teachers())));

router.post('/teachers', ...admin, wrap(async (req, res) => {
  const { firstName = '', lastName = '', subject = '' } = req.body;
  if (!firstName.trim() || !lastName.trim() || !subject.trim()) return res.status(400).json({ error: 'First name, last name and subject are required' });
  const base = `${firstName}.${lastName}`.toLowerCase().replace(/[^a-z0-9.]/g, '') || 'teacher';
  const domain = process.env.SCHOOL_EMAIL_DOMAIN || 'school.com';
  let email = `${base}@${domain}`;
  for (let n = 2; await User.exists({ email }); n++) email = `${base}${n}@${domain}`;
  const password = newPassword();
  const role = await Role.findOne({ name: 'Teacher' });
  const user = await User.create({ email, firstName: firstName.trim(), lastName: lastName.trim(), roleId: role._id, passwordHash: await bcrypt.hash(password, 12) });
  await Profile.create({ userId: user._id, subject });
  res.status(201).json({ email, password }); // plain password is returned only this once
}));

router.put('/teachers/:id/subject', ...admin, wrap(async (req, res) => {
  if (!req.body.subject?.trim()) return res.status(400).json({ error: 'Subject is required' });
  await Profile.updateOne({ userId: req.params.id }, { subject: req.body.subject.trim() }, { upsert: true });
  res.json({ ok: true });
}));

router.post('/teachers/:id/reset-password', ...admin, wrap(async (req, res) => {
  const user = await User.findById(req.params.id).populate('roleId');
  if (user?.roleId?.name !== 'Teacher') return res.status(404).json({ error: 'Teacher not found' });
  const password = newPassword();
  user.passwordHash = await bcrypt.hash(password, 12);
  user.refreshToken = null;
  await user.save();
  res.json({ email: user.email, password });
}));

// Sections with student counts and class teacher
router.get('/sections', ...admin, wrap(async (req, res) => {
  const sections = await Section.find({ deletedAt: null }).populate('classId').lean();
  const counts = await Student.aggregate([{ $match: { deletedAt: null, status: 'Active' } }, { $group: { _id: '$sectionId', n: { $sum: 1 } } }]);
  const incharges = await Incharge.find().lean();
  res.json(sections.filter((s) => s.classId && !s.classId.deletedAt)
    .sort((a, b) => a.classId.displayOrder - b.classId.displayOrder || a.name.localeCompare(b.name))
    .map((s) => ({
      ...s,
      students: counts.find((c) => String(c._id) === String(s._id))?.n || 0,
      inchargeId: incharges.find((i) => String(i.sectionId) === String(s._id))?.teacherId || '',
    })));
}));

router.put('/sections/:id/incharge', ...admin, wrap(async (req, res) => {
  const sectionId = req.params.id, { teacherId } = req.body;
  if (!teacherId) { await Incharge.deleteOne({ sectionId }); return res.json({ ok: true }); }
  await Incharge.updateOne({ sectionId }, { teacherId }, { upsert: true });
  res.json({ ok: true });
}));

router.get('/sections/:id/slots', ...admin, wrap(async (req, res) => res.json(await Slot.find({ sectionId: req.params.id }))));

router.put('/sections/:id/slots', ...admin, wrap(async (req, res) => {
  const { day, period, teacherId } = req.body;
  const key = { sectionId: req.params.id, day, period };
  if (!teacherId) await Slot.deleteOne(key);
  else await Slot.updateOne(key, { teacherId }, { upsert: true });
  res.json({ ok: true });
}));

// Auto fill: class teacher takes period 1 (attendance); others are balanced and never double booked
router.post('/sections/:id/generate', ...admin, wrap(async (req, res) => {
  const sectionId = req.params.id;
  const incharge = await Incharge.findOne({ sectionId });
  if (!incharge) return res.status(400).json({ error: 'Select a class teacher first' });
  const list = (await teachers()).filter((t) => t.subject);
  if (!list.some((t) => String(t._id) === String(incharge.teacherId))) return res.status(400).json({ error: 'Give the class teacher a subject first' });
  const others = await Slot.find({ sectionId: { $ne: sectionId } }).lean();
  const busy = new Set(others.map((s) => `${s.teacherId}-${s.day}-${s.period}`));
  const week = {}, slots = [];
  let empty = 0;
  for (let day = 0; day < DAYS; day++) {
    const today = {};
    for (let period = 0; period < PERIODS; period++) {
      const free = list.filter((t) => !busy.has(`${t._id}-${day}-${period}`));
      const pick = period === 0
        ? free.find((t) => String(t._id) === String(incharge.teacherId))
        : free.filter((t) => (today[t.subject.toLowerCase()] || 0) < 2)
            .sort((a, b) => (today[a.subject.toLowerCase()] || 0) - (today[b.subject.toLowerCase()] || 0) || (week[a._id] || 0) - (week[b._id] || 0))[0];
      if (!pick) { empty++; continue; }
      const key = pick.subject.toLowerCase();
      today[key] = (today[key] || 0) + 1;
      week[pick._id] = (week[pick._id] || 0) + 1;
      slots.push({ sectionId, teacherId: pick._id, day, period });
    }
  }
  await Slot.deleteMany({ sectionId });
  await Slot.insertMany(slots);
  res.json({ empty });
}));

// Logged-in teacher's own timetable
router.get('/mine', authenticate, authorize('Teacher'), wrap(async (req, res) => {
  const populate = { path: 'sectionId', populate: { path: 'classId' } };
  const slots = await Slot.find({ teacherId: req.user._id }).populate(populate);
  const incharge = await Incharge.findOne({ teacherId: req.user._id }).populate(populate);
  const profile = await Profile.findOne({ userId: req.user._id });
  res.json({ slots, incharge: incharge?.sectionId || null, subject: profile?.subject || '' });
}));

module.exports = router;
