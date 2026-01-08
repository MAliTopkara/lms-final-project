const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const userController = require('../controllers/user.controller');

// Configure multer for avatar uploads
const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../uploads/avatars');
    // Create directory if it doesn't exist
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, `avatar-${req.userId}-${uniqueSuffix}${path.extname(file.originalname)}`);
  }
});

const avatarUpload = multer({
  storage: avatarStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (extname && mimetype) {
      return cb(null, true);
    }
    cb(new Error('Only image files (jpeg, jpg, png, gif, webp) are allowed'));
  }
});

// Public routes
router.post('/forgot-password', userController.requestPasswordReset);
router.post('/reset-password', userController.resetPassword);

// Get all roles (for admin forms)
router.get('/roles', authenticate, authorize('admin', 'super_admin'), userController.getAllRoles);

// Profile routes (authenticated users)
router.get('/profile', authenticate, userController.getProfile);
router.put('/profile', authenticate, userController.updateProfile);
router.post('/profile/avatar', authenticate, avatarUpload.single('avatar'), userController.uploadAvatar);
router.put('/profile/email', authenticate, userController.updateEmail);

// Settings/Preferences routes (authenticated users)
router.get('/preferences', authenticate, userController.getPreferences);
router.put('/preferences', authenticate, userController.updatePreferences);

// User CRUD (admin only)
router.get('/', authenticate, authorize('admin', 'super_admin'), userController.getAllUsers);
router.post('/', authenticate, authorize('admin', 'super_admin'), userController.createUser);
router.get('/:id', authenticate, userController.getUserById);
router.put('/:id', authenticate, userController.updateUser);
router.delete('/:id', authenticate, authorize('admin', 'super_admin'), userController.deleteUser);
router.delete('/:id/permanent', authenticate, authorize('super_admin'), userController.permanentDeleteUser);

// Password management
router.post('/:id/change-password', authenticate, userController.changePassword);

// Role update (admin only)
router.put('/:id/role', authenticate, authorize('admin', 'super_admin'), userController.updateUserRole);

module.exports = router;
