const mongoose = require('mongoose');
const ref = (name) => ({ type: mongoose.Schema.Types.ObjectId, ref: name, required: true });

// One teacher = one subject
const profile = new mongoose.Schema({ userId: { ...ref('User'), unique: true }, subject: { type: String, required: true, trim: true } });
// One class teacher per section, one section per class teacher
const incharge = new mongoose.Schema({ sectionId: { ...ref('Section'), unique: true }, teacherId: { ...ref('User'), unique: true } });
const slot = new mongoose.Schema({ sectionId: ref('Section'), teacherId: ref('User'), day: { type: Number, required: true }, period: { type: Number, required: true } });
slot.index({ sectionId: 1, day: 1, period: 1 }, { unique: true });
slot.index({ teacherId: 1, day: 1, period: 1 }, { unique: true }); // no double booking

module.exports = {
  Profile: mongoose.model('TeacherProfile', profile),
  Incharge: mongoose.model('ClassIncharge', incharge),
  Slot: mongoose.model('TimetableSlot', slot),
};
