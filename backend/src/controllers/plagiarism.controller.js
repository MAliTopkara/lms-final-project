const db = require('../models');

/**
 * Calculate text similarity using Levenshtein distance
 */
function levenshteinDistance(str1, str2) {
    const m = str1.length;
    const n = str2.length;
    const dp = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0));

    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;

    for (let i = 1; i <= m; i++) {
        for (let j = 1; j <= n; j++) {
            if (str1[i - 1] === str2[j - 1]) {
                dp[i][j] = dp[i - 1][j - 1];
            } else {
                dp[i][j] = 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
            }
        }
    }

    return dp[m][n];
}

/**
 * Calculate similarity percentage between two texts
 */
function calculateSimilarity(text1, text2) {
    // Normalize texts
    const normalize = (text) => text.toLowerCase().replace(/[^a-zA-Z0-9ğüşıöçĞÜŞİÖÇ\s]/g, '').trim();

    const normalized1 = normalize(text1);
    const normalized2 = normalize(text2);

    if (normalized1 === normalized2) return 100;
    if (!normalized1 || !normalized2) return 0;

    const maxLength = Math.max(normalized1.length, normalized2.length);
    const distance = levenshteinDistance(normalized1, normalized2);

    return ((maxLength - distance) / maxLength) * 100;
}

/**
 * Extract n-grams from text for more robust comparison
 */
function getNGrams(text, n = 3) {
    const words = text.toLowerCase().split(/\s+/).filter(w => w.length > 2);
    const ngrams = new Set();

    for (let i = 0; i <= words.length - n; i++) {
        ngrams.add(words.slice(i, i + n).join(' '));
    }

    return ngrams;
}

/**
 * Calculate Jaccard similarity using n-grams
 */
function jaccardSimilarity(text1, text2, n = 3) {
    const ngrams1 = getNGrams(text1, n);
    const ngrams2 = getNGrams(text2, n);

    if (ngrams1.size === 0 || ngrams2.size === 0) return 0;

    const intersection = new Set([...ngrams1].filter(x => ngrams2.has(x)));
    const union = new Set([...ngrams1, ...ngrams2]);

    return (intersection.size / union.size) * 100;
}

/**
 * Check a submission for plagiarism against other submissions
 */
const checkPlagiarism = async (req, res) => {
    try {
        const { submissionId, submissionType } = req.params;
        const { threshold = 70 } = req.query; // Default 70% similarity threshold

        let submission;
        let otherSubmissions = [];

        if (submissionType === 'assignment') {
            submission = await db.AssignmentSubmission.findByPk(submissionId, {
                include: [{ model: db.Assignment, as: 'assignment' }]
            });

            if (!submission) {
                return res.status(404).json({
                    error: 'Not Found',
                    message: 'Submission not found'
                });
            }

            // Get other submissions for the same assignment
            otherSubmissions = await db.AssignmentSubmission.findAll({
                where: {
                    assignmentId: submission.assignmentId,
                    id: { [db.Sequelize.Op.ne]: submissionId }
                },
                include: [{ model: db.User, as: 'user', attributes: ['id', 'firstName', 'lastName'] }]
            });
        } else if (submissionType === 'content') {
            submission = await db.ContentSubmission.findByPk(submissionId);

            if (!submission) {
                return res.status(404).json({
                    error: 'Not Found',
                    message: 'Submission not found'
                });
            }

            // Get other submissions for the same content
            otherSubmissions = await db.ContentSubmission.findAll({
                where: {
                    contentId: submission.contentId,
                    id: { [db.Sequelize.Op.ne]: submissionId }
                },
                include: [{ model: db.User, as: 'user', attributes: ['id', 'firstName', 'lastName'] }]
            });
        } else {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'Invalid submission type. Use "assignment" or "content"'
            });
        }

        const submissionText = submission.textResponse || submission.content || '';

        if (!submissionText || submissionText.length < 50) {
            return res.json({
                message: 'Text too short for meaningful plagiarism check',
                similarityScore: 0,
                matches: []
            });
        }

        // Compare against each other submission
        const matches = [];
        let highestSimilarity = 0;

        for (const other of otherSubmissions) {
            const otherText = other.textResponse || other.content || '';

            if (otherText.length < 50) continue;

            // Use combination of Jaccard and Levenshtein for better accuracy
            const jaccardScore = jaccardSimilarity(submissionText, otherText, 3);
            const levenshteinScore = calculateSimilarity(
                submissionText.substring(0, 1000),
                otherText.substring(0, 1000)
            );

            // Weighted average
            const combinedScore = (jaccardScore * 0.6 + levenshteinScore * 0.4);

            if (combinedScore >= threshold) {
                matches.push({
                    matchedSubmissionId: other.id,
                    matchedUser: other.user,
                    similarityScore: Math.round(combinedScore * 10) / 10,
                    matchedAt: other.createdAt
                });
            }

            if (combinedScore > highestSimilarity) {
                highestSimilarity = combinedScore;
            }
        }

        // Sort by similarity score
        matches.sort((a, b) => b.similarityScore - a.similarityScore);

        // Update submission with plagiarism score
        if (submissionType === 'assignment') {
            await submission.update({
                metadata: {
                    ...submission.metadata,
                    plagiarismScore: Math.round(highestSimilarity * 10) / 10,
                    checkedAt: new Date()
                }
            });
        }

        res.json({
            submissionId,
            overallSimilarityScore: Math.round(highestSimilarity * 10) / 10,
            threshold: parseInt(threshold),
            flagged: highestSimilarity >= threshold,
            matchCount: matches.length,
            matches: matches.slice(0, 10) // Top 10 matches
        });
    } catch (error) {
        console.error('Plagiarism check error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Batch check all submissions for an assignment
 */
const batchCheckPlagiarism = async (req, res) => {
    try {
        const { type, itemId } = req.params;
        const { threshold = 70 } = req.query;

        let submissions = [];

        if (type === 'assignment') {
            submissions = await db.AssignmentSubmission.findAll({
                where: { assignmentId: itemId },
                include: [{ model: db.User, as: 'user', attributes: ['id', 'firstName', 'lastName'] }]
            });
        } else if (type === 'content') {
            submissions = await db.ContentSubmission.findAll({
                where: { contentId: itemId },
                include: [{ model: db.User, as: 'user', attributes: ['id', 'firstName', 'lastName'] }]
            });
        } else {
            return res.status(400).json({ error: 'Invalid type' });
        }

        // Map submissions for display
        const submissionList = submissions.map(s => ({
            id: s.id,
            student: s.user,
            textLength: (s.textResponse || s.content || '').length,
            preview: (s.textResponse || s.content || '').substring(0, 100) + '...',
            submittedAt: s.createdAt
        }));

        if (submissions.length < 2) {
            return res.json({
                message: 'Not enough submissions to check for plagiarism',
                type,
                itemId,
                totalSubmissions: submissions.length,
                allSubmissions: submissionList,
                results: []
            });
        }

        const results = [];

        // Compare each pair
        for (let i = 0; i < submissions.length; i++) {
            const sub1 = submissions[i];
            const text1 = sub1.textResponse || sub1.content || '';

            if (text1.length < 50) continue;

            let highestMatch = { score: 0, matchedWith: null };

            for (let j = 0; j < submissions.length; j++) {
                if (i === j) continue;

                const sub2 = submissions[j];
                const text2 = sub2.textResponse || sub2.content || '';

                if (text2.length < 50) continue;

                const jaccardScore = jaccardSimilarity(text1, text2, 3);
                const levenshteinScore = calculateSimilarity(
                    text1.substring(0, 1000),
                    text2.substring(0, 1000)
                );
                const combinedScore = (jaccardScore * 0.6 + levenshteinScore * 0.4);

                if (combinedScore > highestMatch.score) {
                    highestMatch = {
                        score: combinedScore,
                        matchedWith: sub2.user
                    };
                }
            }

            results.push({
                submissionId: sub1.id,
                student: sub1.user,
                highestSimilarity: Math.round(highestMatch.score * 10) / 10,
                matchedWith: highestMatch.matchedWith,
                flagged: highestMatch.score >= threshold
            });
        }

        // Sort by similarity
        results.sort((a, b) => b.highestSimilarity - a.highestSimilarity);

        res.json({
            type,
            itemId,
            totalSubmissions: submissions.length,
            threshold: parseInt(threshold),
            flaggedCount: results.filter(r => r.flagged).length,
            results,
            allSubmissions: submissionList
        });
    } catch (error) {
        console.error('Batch plagiarism check error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

module.exports = {
    checkPlagiarism,
    batchCheckPlagiarism
};
