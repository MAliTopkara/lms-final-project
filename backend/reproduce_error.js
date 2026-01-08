const db = require('./src/models');

async function testFetch(quizId) {
    try {
        await db.sequelize.authenticate();
        console.log('Connected');

        console.log('Fetching quiz', quizId);
        const quiz = await db.Quiz.findByPk(quizId, {
            include: [
                {
                    model: db.Course,
                    as: 'course',
                    attributes: ['id', 'title', 'slug', 'instructorId']
                },
                {
                    model: db.Question,
                    as: 'questions',
                    attributes: { exclude: ['correctAnswer', 'explanation'] },
                    through: { attributes: ['orderIndex'] }
                }
            ]
        });

        if (!quiz) console.log('Quiz not found');
        else {
            console.log('Quiz found:', quiz.title);
            console.log('Questions:', quiz.questions.length);
        }

    } catch (e) {
        console.error('FULL ERROR:', e);
    }
    process.exit();
}

testFetch('09298a15-40f7-4175-bced-b329430918d3');
