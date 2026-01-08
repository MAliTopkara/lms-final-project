const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const scormController = require('../controllers/scorm.controller');

// Configure multer for SCORM package uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '../../uploads/temp'));
    },
    filename: (req, file, cb) => {
        cb(null, `scorm-${Date.now()}-${file.originalname}`);
    }
});

const upload = multer({
    storage,
    fileFilter: (req, file, cb) => {
        if (file.mimetype === 'application/zip' || file.mimetype === 'application/x-zip-compressed') {
            cb(null, true);
        } else {
            cb(new Error('Only .zip files are allowed'), false);
        }
    },
    limits: {
        fileSize: 500 * 1024 * 1024 // 500MB max
    }
});

// Upload SCORM package (Instructors only)
router.post('/upload',
    authenticate,
    authorize('instructor', 'admin', 'super_admin'),
    upload.single('scormPackage'),
    scormController.uploadScorm
);

// Get SCORM progress for current user
router.get('/progress/:contentId', authenticate, scormController.getProgress);

// SCORM API endpoints
router.get('/api/:contentId/getValue', authenticate, scormController.getValue);
router.post('/api/:contentId/setValue', authenticate, scormController.setValue);
router.post('/api/:contentId/commit', authenticate, scormController.commit);
router.post('/api/:contentId/finish', authenticate, scormController.finish);

module.exports = router;
