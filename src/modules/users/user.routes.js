const express = require('express');
const bcrypt = require('bcryptjs');
const { body, validationResult } = require('express-validator');
const User = require('./user.model');
const Role = require('./role.model');
const { authenticate, authorize } = require('../../middleware/auth');

const router = express.Router();

// Get all users (Admin only)
router.get('/', authenticate, authorize('SuperAdmin', 'Principal'), async (req, res) => {
  try {
    const users = await User.find({ deletedAt: null })
      .populate('roleId')
      .select('-passwordHash -refreshToken')
      .sort({ createdAt: -1 });
    
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Create user (Admin only)
router.post('/', authenticate, authorize('SuperAdmin'), [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6 }),
  body('firstName').notEmpty().trim(),
  body('lastName').notEmpty().trim(),
  body('roleId').notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password, firstName, lastName, roleId } = req.body;

    // Check if user exists
    const existingUser = await User.findOne({ email, deletedAt: null });
    if (existingUser) {
      return res.status(400).json({ error: 'User with this email already exists' });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Create user
    const user = await User.create({
      email,
      passwordHash,
      firstName,
      lastName,
      roleId,
      isActive: true
    });

    const populatedUser = await User.findById(user._id)
      .populate('roleId')
      .select('-passwordHash -refreshToken');

    res.status(201).json({
      message: 'User created successfully',
      user: populatedUser
    });
  } catch (error) {
    console.error('Create user error:', error);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

// Get user by ID
router.get('/:id', authenticate, async (req, res) => {
  try {
    const user = await User.findOne({ 
      _id: req.params.id, 
      deletedAt: null 
    })
      .populate('roleId')
      .select('-passwordHash -refreshToken');

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(user);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

// Update user
router.put('/:id', authenticate, authorize('SuperAdmin'), async (req, res) => {
  try {
    const { firstName, lastName, roleId, isActive } = req.body;

    const user = await User.findOne({ 
      _id: req.params.id, 
      deletedAt: null 
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (firstName) user.firstName = firstName;
    if (lastName) user.lastName = lastName;
    if (roleId) user.roleId = roleId;
    if (typeof isActive !== 'undefined') user.isActive = isActive;

    await user.save();

    const updatedUser = await User.findById(user._id)
      .populate('roleId')
      .select('-passwordHash -refreshToken');

    res.json({
      message: 'User updated successfully',
      user: updatedUser
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// Delete user (soft delete)
router.delete('/:id', authenticate, authorize('SuperAdmin'), async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user || user.deletedAt) {
      return res.status(404).json({ error: 'User not found' });
    }

    user.deletedAt = new Date();
    await user.save();

    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

module.exports = router;
