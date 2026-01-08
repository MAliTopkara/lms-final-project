const db = require('../models');
const path = require('path');
const fs = require('fs');
const { promisify } = require('util');
const { exec } = require('child_process');
const execAsync = promisify(exec);

/**
 * Upload and process SCORM package
 */
const uploadScorm = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'No SCORM package file uploaded'
            });
        }

        const { moduleId, title, description } = req.body;

        if (!moduleId || !title) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'moduleId and title are required'
            });
        }

        // Verify module exists and user has permission
        const module = await db.Module.findByPk(moduleId, {
            include: [{
                model: db.Course,
                as: 'course'
            }]
        });

        if (!module) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Module not found'
            });
        }

        const isOwner = module.course?.instructorId === req.userId;
        const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

        if (!isOwner && !isAdmin) {
            return res.status(403).json({
                error: 'Forbidden',
                message: 'You can only add content to your own courses'
            });
        }

        // Create content record first to get ID
        const maxOrder = await db.Content.max('orderIndex', { where: { moduleId } });
        const orderIndex = (maxOrder || 0) + 1;

        const content = await db.Content.create({
            moduleId,
            title,
            description,
            type: 'scorm',
            orderIndex,
            isPublished: false,
            metadata: {
                status: 'processing',
                originalFilename: req.file.originalname
            }
        });

        // Create SCORM directory
        const scormDir = path.join(__dirname, '../../uploads/scorm', content.id);
        await fs.promises.mkdir(scormDir, { recursive: true });

        // Move uploaded file
        const zipPath = path.join(scormDir, 'package.zip');
        await fs.promises.rename(req.file.path, zipPath);

        // Unzip the package
        try {
            // Use PowerShell on Windows to extract
            await execAsync(`powershell -Command "Expand-Archive -Path '${zipPath}' -DestinationPath '${scormDir}' -Force"`);
        } catch (unzipError) {
            console.error('Unzip error:', unzipError);
            await content.update({
                metadata: {
                    ...content.metadata,
                    status: 'error',
                    error: 'Failed to extract SCORM package'
                }
            });
            return res.status(500).json({
                error: 'Processing Error',
                message: 'Failed to extract SCORM package'
            });
        }

        // Parse imsmanifest.xml to find launch file
        const manifestPath = path.join(scormDir, 'imsmanifest.xml');
        let launchFile = 'index.html'; // default
        let scormVersion = '1.2';

        if (fs.existsSync(manifestPath)) {
            const manifestContent = await fs.promises.readFile(manifestPath, 'utf-8');

            // Simple regex to find launch file (resource with href)
            const hrefMatch = manifestContent.match(/href="([^"]+\.html?)"/i);
            if (hrefMatch) {
                launchFile = hrefMatch[1];
            }

            // Detect SCORM version
            if (manifestContent.includes('adlcp:scormType') || manifestContent.includes('adlcp_v3')) {
                scormVersion = '2004';
            }
        }

        // Update content with processed data
        await content.update({
            url: `/uploads/scorm/${content.id}/${launchFile}`,
            fileSize: req.file.size,
            metadata: {
                status: 'ready',
                originalFilename: req.file.originalname,
                scormVersion,
                launchFile,
                extractedPath: scormDir
            }
        });

        res.status(201).json({
            message: 'SCORM package uploaded and processed successfully',
            content: content.toJSON()
        });

    } catch (error) {
        console.error('Upload SCORM error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Get SCORM progress for a user
 */
const getProgress = async (req, res) => {
    try {
        const { contentId } = req.params;

        let progress = await db.ScormProgress.findOne({
            where: {
                userId: req.userId,
                contentId
            }
        });

        // If no progress exists, create initial record
        if (!progress) {
            progress = await db.ScormProgress.create({
                userId: req.userId,
                contentId,
                lessonStatus: 'not attempted',
                entryMode: 'ab-initio'
            });
        }

        res.json({ progress });
    } catch (error) {
        console.error('Get SCORM progress error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * SCORM API - LMSGetValue
 */
const getValue = async (req, res) => {
    try {
        const { contentId } = req.params;
        const { element } = req.query;

        const progress = await db.ScormProgress.findOne({
            where: {
                userId: req.userId,
                contentId
            }
        });

        if (!progress) {
            return res.json({ value: '', error: '301' }); // Not initialized
        }

        // Map SCORM elements to database fields
        const elementMap = {
            'cmi.core.lesson_location': progress.lessonLocation || '',
            'cmi.core.lesson_status': progress.lessonStatus || 'not attempted',
            'cmi.core.entry': progress.entryMode || '',
            'cmi.core.score.raw': progress.scoreRaw || '',
            'cmi.core.score.max': progress.scoreMax || '100',
            'cmi.core.score.min': progress.scoreMin || '0',
            'cmi.core.total_time': progress.totalTime || '0000:00:00.00',
            'cmi.suspend_data': progress.suspendData || '',
            'cmi.launch_data': progress.launchData || ''
        };

        // Check cmiData for any custom elements
        let value = elementMap[element];
        if (value === undefined && progress.cmiData?.[element]) {
            value = progress.cmiData[element];
        }

        res.json({ value: value ?? '', error: '0' });
    } catch (error) {
        console.error('SCORM GetValue error:', error);
        res.status(500).json({ value: '', error: '101' });
    }
};

/**
 * SCORM API - LMSSetValue
 */
const setValue = async (req, res) => {
    try {
        const { contentId } = req.params;
        const { element, value } = req.body;

        let progress = await db.ScormProgress.findOne({
            where: {
                userId: req.userId,
                contentId
            }
        });

        if (!progress) {
            progress = await db.ScormProgress.create({
                userId: req.userId,
                contentId
            });
        }

        // Map SCORM elements to database fields
        const updateData = {};
        switch (element) {
            case 'cmi.core.lesson_location':
                updateData.lessonLocation = value;
                break;
            case 'cmi.core.lesson_status':
                updateData.lessonStatus = value;
                break;
            case 'cmi.core.score.raw':
                updateData.scoreRaw = parseFloat(value) || 0;
                break;
            case 'cmi.core.score.max':
                updateData.scoreMax = parseFloat(value) || 100;
                break;
            case 'cmi.core.score.min':
                updateData.scoreMin = parseFloat(value) || 0;
                break;
            case 'cmi.core.session_time':
                updateData.sessionTime = value;
                break;
            case 'cmi.suspend_data':
                updateData.suspendData = value;
                break;
            case 'cmi.core.exit':
                updateData.exitReason = value;
                break;
            default:
                // Store in cmiData for any other elements
                const cmiData = progress.cmiData || {};
                cmiData[element] = value;
                updateData.cmiData = cmiData;
        }

        await progress.update(updateData);

        res.json({ error: '0' });
    } catch (error) {
        console.error('SCORM SetValue error:', error);
        res.status(500).json({ error: '101' });
    }
};

/**
 * SCORM API - LMSCommit
 */
const commit = async (req, res) => {
    try {
        const { contentId } = req.params;

        const progress = await db.ScormProgress.findOne({
            where: {
                userId: req.userId,
                contentId
            }
        });

        if (!progress) {
            return res.json({ error: '301' });
        }

        // Update total_time by adding session_time
        if (progress.sessionTime) {
            const newTotalTime = addScormTimes(progress.totalTime || '0000:00:00.00', progress.sessionTime);
            await progress.update({
                totalTime: newTotalTime,
                sessionTime: null // Reset session time after commit
            });
        }

        // If lesson is completed/passed, update entry to resume for next session
        if (['completed', 'passed'].includes(progress.lessonStatus)) {
            await progress.update({ entryMode: '' }); // No more resume needed
        } else if (progress.suspendData || progress.lessonLocation) {
            await progress.update({ entryMode: 'resume' });
        }

        res.json({ error: '0' });
    } catch (error) {
        console.error('SCORM Commit error:', error);
        res.status(500).json({ error: '101' });
    }
};

/**
 * SCORM API - LMSFinish
 */
const finish = async (req, res) => {
    try {
        const { contentId } = req.params;

        const progress = await db.ScormProgress.findOne({
            where: {
                userId: req.userId,
                contentId
            }
        });

        if (!progress) {
            return res.json({ error: '301' });
        }

        // Final commit
        if (progress.sessionTime) {
            const newTotalTime = addScormTimes(progress.totalTime || '0000:00:00.00', progress.sessionTime);
            await progress.update({
                totalTime: newTotalTime,
                sessionTime: null
            });
        }

        // Update Progress table for course completion tracking
        await db.Progress.upsert({
            userId: req.userId,
            contentId,
            completed: ['completed', 'passed'].includes(progress.lessonStatus),
            progress: progress.lessonStatus === 'completed' || progress.lessonStatus === 'passed' ? 100
                : progress.lessonStatus === 'incomplete' ? 50
                    : 0,
            lastAccessedAt: new Date()
        });

        res.json({ error: '0' });
    } catch (error) {
        console.error('SCORM Finish error:', error);
        res.status(500).json({ error: '101' });
    }
};

/**
 * Helper function to add SCORM time formats
 * Format: HHHH:MM:SS.SS
 */
function addScormTimes(time1, time2) {
    const parseTime = (t) => {
        const match = t.match(/(\d+):(\d+):(\d+)\.?(\d*)/);
        if (!match) return 0;
        return parseInt(match[1]) * 3600 + parseInt(match[2]) * 60 + parseFloat(match[3] + '.' + (match[4] || '0'));
    };

    const totalSeconds = parseTime(time1) + parseTime(time2);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = (totalSeconds % 60).toFixed(2);

    return `${hours.toString().padStart(4, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.padStart(5, '0')}`;
}

module.exports = {
    uploadScorm,
    getProgress,
    getValue,
    setValue,
    commit,
    finish
};
