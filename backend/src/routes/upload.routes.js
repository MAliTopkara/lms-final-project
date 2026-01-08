const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { authenticate } = require('../middleware/auth.middleware');

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        // Create subdirectories based on file type
        let subDir = 'misc';
        if (file.mimetype.startsWith('video/')) {
            subDir = 'videos';
        } else if (file.mimetype === 'application/pdf') {
            subDir = 'pdfs';
        } else if (file.mimetype.startsWith('image/')) {
            subDir = 'images';
        } else if (file.mimetype.includes('document') || file.mimetype.includes('word') || file.mimetype.includes('presentation') || file.mimetype.includes('spreadsheet')) {
            subDir = 'documents';
        }

        const destPath = path.join(uploadsDir, subDir);
        if (!fs.existsSync(destPath)) {
            fs.mkdirSync(destPath, { recursive: true });
        }
        cb(null, destPath);
    },
    filename: (req, file, cb) => {
        // Generate unique filename with original extension
        const ext = path.extname(file.originalname);
        const filename = `${uuidv4()}${ext}`;
        cb(null, filename);
    }
});

// File filter
const fileFilter = (req, file, cb) => {
    // Allowed file types
    const allowedMimes = [
        // Videos
        'video/mp4', 'video/webm', 'video/ogg', 'video/quicktime',
        // PDFs
        'application/pdf',
        // Images
        'image/jpeg', 'image/png', 'image/gif', 'image/webp',
        // Documents
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ];

    if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error(`File type ${file.mimetype} is not allowed`), false);
    }
};

// Configure multer
const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 100 * 1024 * 1024 // 100MB limit
    }
});

/**
 * Upload single file
 * POST /api/uploads/file
 */
router.post('/file', authenticate, upload.single('file'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'No file uploaded'
            });
        }

        // Determine subdirectory
        let subDir = 'misc';
        if (req.file.mimetype.startsWith('video/')) {
            subDir = 'videos';
        } else if (req.file.mimetype === 'application/pdf') {
            subDir = 'pdfs';
        } else if (req.file.mimetype.startsWith('image/')) {
            subDir = 'images';
        } else if (req.file.mimetype.includes('document') || req.file.mimetype.includes('word')) {
            subDir = 'documents';
        }

        // Generate URL for the file
        const fileUrl = `/uploads/${subDir}/${req.file.filename}`;

        res.status(201).json({
            message: 'File uploaded successfully',
            url: fileUrl,
            file: {
                filename: req.file.filename,
                originalname: req.file.originalname,
                mimetype: req.file.mimetype,
                size: req.file.size,
                path: fileUrl
            }
        });
    } catch (error) {
        console.error('File upload error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
});

/**
 * Upload multiple files
 * POST /api/uploads/files
 */
router.post('/files', authenticate, upload.array('files', 10), (req, res) => {
    try {
        if (!req.files || req.files.length === 0) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'No files uploaded'
            });
        }

        const uploadedFiles = req.files.map(file => {
            let subDir = 'misc';
            if (file.mimetype.startsWith('video/')) {
                subDir = 'videos';
            } else if (file.mimetype === 'application/pdf') {
                subDir = 'pdfs';
            } else if (file.mimetype.startsWith('image/')) {
                subDir = 'images';
            } else if (file.mimetype.includes('document') || file.mimetype.includes('word')) {
                subDir = 'documents';
            }

            return {
                filename: file.filename,
                originalname: file.originalname,
                mimetype: file.mimetype,
                size: file.size,
                url: `/uploads/${subDir}/${file.filename}`
            };
        });

        res.status(201).json({
            message: `${uploadedFiles.length} files uploaded successfully`,
            files: uploadedFiles
        });
    } catch (error) {
        console.error('Files upload error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
});

/**
 * Delete file
 * DELETE /api/uploads/:filename
 */
router.delete('/:subdir/:filename', authenticate, (req, res) => {
    try {
        const { subdir, filename } = req.params;
        const filePath = path.join(uploadsDir, subdir, filename);

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'File not found'
            });
        }

        fs.unlinkSync(filePath);

        res.json({
            message: 'File deleted successfully'
        });
    } catch (error) {
        console.error('File delete error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
});

// Error handler for multer
router.use((error, req, res, next) => {
    if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'File size too large. Maximum size is 100MB'
            });
        }
        return res.status(400).json({
            error: 'Bad Request',
            message: error.message
        });
    }

    if (error) {
        return res.status(400).json({
            error: 'Bad Request',
            message: error.message
        });
    }

    next();
});

module.exports = router;
