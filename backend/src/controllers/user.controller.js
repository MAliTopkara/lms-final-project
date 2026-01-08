const db = require('../models');
const { hashPassword, comparePassword } = require('../utils/password.util');
const { Op } = require('sequelize');
const crypto = require('crypto');

/**
 * Get all users with pagination and filtering
 */
const getAllUsers = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      search,
      role,
      isActive,
      sortBy = 'created_at',
      sortOrder = 'DESC'
    } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const where = {};

    // Search filter
    if (search) {
      where[Op.or] = [
        { firstName: { [Op.iLike]: `%${search}%` } },
        { lastName: { [Op.iLike]: `%${search}%` } },
        { email: { [Op.iLike]: `%${search}%` } },
        { username: { [Op.iLike]: `%${search}%` } }
      ];
    }

    // Active status filter
    if (isActive !== undefined) {
      where.isActive = isActive === 'true';
    }

    // Build role filter
    const include = [{
      model: db.Role,
      as: 'roles',
      attributes: ['id', 'name', 'displayName'],
      ...(role && { where: { name: role } })
    }];

    const { count, rows: users } = await db.User.findAndCountAll({
      where,
      include,
      attributes: { exclude: ['password', 'twoFactorSecret', 'passwordResetToken', 'emailVerificationToken'] },
      order: [[sortBy, sortOrder.toUpperCase()]],
      limit: parseInt(limit),
      offset,
      distinct: true
    });

    const totalPages = Math.ceil(count / parseInt(limit));

    res.json({
      users,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalItems: count,
        itemsPerPage: parseInt(limit),
        hasNextPage: parseInt(page) < totalPages,
        hasPrevPage: parseInt(page) > 1
      }
    });
  } catch (error) {
    console.error('Get all users error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Get user by ID
 */
const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await db.User.findByPk(id, {
      include: [
        {
          model: db.Role,
          as: 'roles',
          attributes: ['id', 'name', 'displayName', 'permissions']
        },
        {
          model: db.Enrollment,
          as: 'enrollments',
          include: [{
            model: db.Course,
            as: 'course',
            attributes: ['id', 'title', 'slug']
          }]
        }
      ],
      attributes: { exclude: ['password', 'twoFactorSecret', 'passwordResetToken', 'emailVerificationToken'] }
    });

    if (!user) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }

    // Check if user can view this profile
    const isOwnProfile = req.userId === id;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwnProfile && !isAdmin) {
      // Return limited data for non-admins viewing other profiles
      return res.json({
        user: {
          id: user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          avatar: user.avatar,
          roles: user.roles.map(r => ({ name: r.name, displayName: r.displayName }))
        }
      });
    }

    res.json({ user });
  } catch (error) {
    console.error('Get user by ID error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Create new user (Admin only)
 */
const createUser = async (req, res) => {
  try {
    const { email, username, password, firstName, lastName, phoneNumber, roles: roleNames, isActive = true } = req.body;

    // Validation
    if (!email || !username || !password || !firstName || !lastName) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Missing required fields: email, username, password, firstName, lastName'
      });
    }

    // Check if user exists
    const existingUser = await db.User.findOne({
      where: {
        [Op.or]: [{ email }, { username }]
      }
    });

    if (existingUser) {
      return res.status(409).json({
        error: 'Conflict',
        message: 'User with this email or username already exists'
      });
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Create user
    const user = await db.User.create({
      email,
      username,
      password: hashedPassword,
      firstName,
      lastName,
      phoneNumber,
      isActive,
      isEmailVerified: true // Admin-created users are verified
    });

    // Assign roles
    if (roleNames && roleNames.length > 0) {
      const roles = await db.Role.findAll({
        where: { name: { [Op.in]: roleNames } }
      });
      await user.setRoles(roles);
    } else {
      // Default to student role
      const studentRole = await db.Role.findOne({ where: { name: 'student' } });
      if (studentRole) {
        await user.addRole(studentRole);
      }
    }

    // Reload with roles
    const createdUser = await db.User.findByPk(user.id, {
      include: [{
        model: db.Role,
        as: 'roles',
        attributes: ['id', 'name', 'displayName']
      }],
      attributes: { exclude: ['password', 'twoFactorSecret', 'passwordResetToken', 'emailVerificationToken'] }
    });

    res.status(201).json({
      message: 'User created successfully',
      user: createdUser
    });
  } catch (error) {
    console.error('Create user error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Update user
 */
const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { firstName, lastName, phoneNumber, avatar, isActive, roles: roleNames } = req.body;

    const user = await db.User.findByPk(id);

    if (!user) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }

    // Check permissions
    const isOwnProfile = req.userId === id;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwnProfile && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only update your own profile'
      });
    }

    // Regular users can only update certain fields
    const updateData = {};
    if (firstName) updateData.firstName = firstName;
    if (lastName) updateData.lastName = lastName;
    if (phoneNumber !== undefined) updateData.phoneNumber = phoneNumber;
    if (avatar !== undefined) updateData.avatar = avatar;

    // Only admins can update these fields
    if (isAdmin) {
      if (isActive !== undefined) updateData.isActive = isActive;

      // Update roles
      if (roleNames && roleNames.length > 0) {
        const roles = await db.Role.findAll({
          where: { name: { [Op.in]: roleNames } }
        });
        await user.setRoles(roles);
      }
    }

    await user.update(updateData);

    // Reload with associations
    const updatedUser = await db.User.findByPk(id, {
      include: [{
        model: db.Role,
        as: 'roles',
        attributes: ['id', 'name', 'displayName']
      }],
      attributes: { exclude: ['password', 'twoFactorSecret', 'passwordResetToken', 'emailVerificationToken'] }
    });

    res.json({
      message: 'User updated successfully',
      user: updatedUser
    });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Delete user (Soft delete - deactivate)
 */
const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await db.User.findByPk(id);

    if (!user) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }

    // Prevent self-deletion
    if (req.userId === id) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'You cannot delete your own account'
      });
    }

    // Soft delete - deactivate
    await user.update({ isActive: false });

    res.json({
      message: 'User deactivated successfully'
    });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Hard delete user (Super Admin only)
 */
const permanentDeleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await db.User.findByPk(id);

    if (!user) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }

    // Prevent self-deletion
    if (req.userId === id) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'You cannot delete your own account'
      });
    }

    await user.destroy();

    res.json({
      message: 'User permanently deleted'
    });
  } catch (error) {
    console.error('Permanent delete user error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Change password
 */
const changePassword = async (req, res) => {
  try {
    const { id } = req.params;
    const { currentPassword, newPassword } = req.body;

    // Users can only change their own password (unless admin)
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));
    if (req.userId !== id && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only change your own password'
      });
    }

    const user = await db.User.findByPk(id);

    if (!user) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }

    // Non-admins must provide current password
    if (!isAdmin || req.userId === id) {
      if (!currentPassword) {
        return res.status(400).json({
          error: 'Bad Request',
          message: 'Current password is required'
        });
      }

      const isValid = await comparePassword(currentPassword, user.password);
      if (!isValid) {
        return res.status(401).json({
          error: 'Unauthorized',
          message: 'Current password is incorrect'
        });
      }
    }

    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'New password must be at least 8 characters'
      });
    }

    const hashedPassword = await hashPassword(newPassword);
    await user.update({ password: hashedPassword });

    res.json({
      message: 'Password changed successfully'
    });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Request password reset
 */
const requestPasswordReset = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Email is required'
      });
    }

    const user = await db.User.findOne({ where: { email } });

    // Always return success to prevent email enumeration
    if (!user) {
      return res.json({
        message: 'If the email exists, a password reset link has been sent'
      });
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    const resetExpires = new Date(Date.now() + 3600000); // 1 hour

    await user.update({
      passwordResetToken: hashedToken,
      passwordResetExpires: resetExpires
    });

    // In production, send email here
    // For now, log the token (development only)
    console.log(`Password reset token for ${email}: ${resetToken}`);

    res.json({
      message: 'If the email exists, a password reset link has been sent',
      // Development only - remove in production
      ...(process.env.NODE_ENV === 'development' && { resetToken })
    });
  } catch (error) {
    console.error('Request password reset error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Reset password with token
 */
const resetPassword = async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Token and new password are required'
      });
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await db.User.findOne({
      where: {
        passwordResetToken: hashedToken,
        passwordResetExpires: { [Op.gt]: new Date() }
      }
    });

    if (!user) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Invalid or expired reset token'
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Password must be at least 8 characters'
      });
    }

    const hashedPassword = await hashPassword(newPassword);

    await user.update({
      password: hashedPassword,
      passwordResetToken: null,
      passwordResetExpires: null
    });

    res.json({
      message: 'Password reset successfully'
    });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Get user profile (own profile)
 */
const getProfile = async (req, res) => {
  try {
    const user = await db.User.findByPk(req.userId, {
      include: [
        {
          model: db.Role,
          as: 'roles',
          attributes: ['id', 'name', 'displayName', 'permissions']
        },
        {
          model: db.Enrollment,
          as: 'enrollments',
          include: [{
            model: db.Course,
            as: 'course',
            attributes: ['id', 'title', 'slug', 'thumbnail']
          }],
          limit: 10,
          order: [['created_at', 'DESC']]
        },
        {
          model: db.Progress,
          as: 'progress',
          limit: 10,
          order: [['updated_at', 'DESC']]
        }
      ],
      attributes: { exclude: ['password', 'twoFactorSecret', 'passwordResetToken', 'emailVerificationToken'] }
    });

    if (!user) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }

    res.json({ user });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Update profile (own profile)
 */
const updateProfile = async (req, res) => {
  try {
    const { firstName, lastName, phoneNumber, avatar } = req.body;

    const user = await db.User.findByPk(req.userId);

    if (!user) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }

    const updateData = {};
    if (firstName) updateData.firstName = firstName;
    if (lastName) updateData.lastName = lastName;
    if (phoneNumber !== undefined) updateData.phoneNumber = phoneNumber;
    if (avatar !== undefined) updateData.avatar = avatar;

    await user.update(updateData);

    const updatedUser = await db.User.findByPk(req.userId, {
      include: [{
        model: db.Role,
        as: 'roles',
        attributes: ['id', 'name', 'displayName']
      }],
      attributes: { exclude: ['password', 'twoFactorSecret', 'passwordResetToken', 'emailVerificationToken'] }
    });

    res.json({
      message: 'Profile updated successfully',
      user: updatedUser
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Get all roles
 */
const getAllRoles = async (req, res) => {
  try {
    const roles = await db.Role.findAll({
      where: { isActive: true },
      attributes: ['id', 'name', 'displayName', 'description', 'permissions']
    });

    res.json({ roles });
  } catch (error) {
    console.error('Get all roles error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Get user preferences/settings
 */
const getPreferences = async (req, res) => {
  try {
    const user = await db.User.findByPk(req.userId, {
      attributes: ['id', 'preferences']
    });

    if (!user) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }

    // Return default preferences if not set
    const defaultPreferences = {
      language: 'en',
      emailNotifications: true,
      pushNotifications: true,
      courseUpdates: true,
      marketingEmails: false
    };

    res.json({
      preferences: user.preferences || defaultPreferences
    });
  } catch (error) {
    console.error('Get preferences error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Update user preferences/settings
 */
const updatePreferences = async (req, res) => {
  try {
    const { language, emailNotifications, pushNotifications, courseUpdates, marketingEmails } = req.body;

    const user = await db.User.findByPk(req.userId);

    if (!user) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }

    // Validate language
    const allowedLanguages = ['en', 'tr'];
    if (language && !allowedLanguages.includes(language)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Invalid language. Allowed: en, tr'
      });
    }

    // Merge with existing preferences
    const currentPreferences = user.preferences || {};
    const updatedPreferences = {
      ...currentPreferences,
      ...(language !== undefined && { language }),
      ...(emailNotifications !== undefined && { emailNotifications: !!emailNotifications }),
      ...(pushNotifications !== undefined && { pushNotifications: !!pushNotifications }),
      ...(courseUpdates !== undefined && { courseUpdates: !!courseUpdates }),
      ...(marketingEmails !== undefined && { marketingEmails: !!marketingEmails })
    };

    await user.update({ preferences: updatedPreferences });

    res.json({
      message: 'Preferences updated successfully',
      preferences: updatedPreferences
    });
  } catch (error) {
    console.error('Update preferences error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Update email (with verification)
 */
const updateEmail = async (req, res) => {
  try {
    const { newEmail, password } = req.body;

    if (!newEmail || !password) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'New email and password are required'
      });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newEmail)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Invalid email format'
      });
    }

    const user = await db.User.findByPk(req.userId);

    if (!user) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }

    // Verify password
    const isValid = await comparePassword(password, user.password);
    if (!isValid) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Password is incorrect'
      });
    }

    // Check if email is already in use
    const existingUser = await db.User.findOne({
      where: { email: newEmail.toLowerCase() }
    });

    if (existingUser && existingUser.id !== req.userId) {
      return res.status(409).json({
        error: 'Conflict',
        message: 'Email is already in use'
      });
    }

    // Update email
    await user.update({ email: newEmail.toLowerCase() });

    res.json({
      message: 'Email updated successfully',
      email: newEmail.toLowerCase()
    });
  } catch (error) {
    console.error('Update email error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Upload avatar
 */
const uploadAvatar = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'No file uploaded'
      });
    }

    const user = await db.User.findByPk(req.userId);

    if (!user) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }

    // Generate avatar URL
    const avatarUrl = `/uploads/avatars/${req.file.filename}`;

    await user.update({ avatar: avatarUrl });

    res.json({
      message: 'Avatar uploaded successfully',
      avatar: avatarUrl
    });
  } catch (error) {
    console.error('Upload avatar error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};
/**
 * Update user role (Admin only)
 */
const updateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!role) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Role is required'
      });
    }

    const user = await db.User.findByPk(id);

    if (!user) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }

    // Prevent changing own role
    if (req.userId === id) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'You cannot change your own role'
      });
    }

    // Find the role
    const newRole = await db.Role.findOne({ where: { name: role } });
    if (!newRole) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Role not found'
      });
    }

    // Set new role (replaces existing roles)
    await user.setRoles([newRole]);

    // Reload with roles
    const updatedUser = await db.User.findByPk(id, {
      include: [{
        model: db.Role,
        as: 'roles',
        attributes: ['id', 'name', 'displayName']
      }],
      attributes: { exclude: ['password', 'twoFactorSecret', 'passwordResetToken', 'emailVerificationToken'] }
    });

    res.json({
      message: 'User role updated successfully',
      user: updatedUser
    });
  } catch (error) {
    console.error('Update user role error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  permanentDeleteUser,
  changePassword,
  requestPasswordReset,
  resetPassword,
  getProfile,
  updateProfile,
  getAllRoles,
  getPreferences,
  updatePreferences,
  updateEmail,
  uploadAvatar,
  updateUserRole
};
