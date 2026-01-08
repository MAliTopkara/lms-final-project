'use strict';

module.exports = {
    up: async (queryInterface, Sequelize) => {
        // Create gradebook_columns table
        await queryInterface.createTable('gradebook_columns', {
            id: {
                type: Sequelize.UUID,
                defaultValue: Sequelize.UUIDV4,
                primaryKey: true
            },
            course_id: {
                type: Sequelize.UUID,
                allowNull: false,
                references: {
                    model: 'courses',
                    key: 'id'
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE'
            },
            name: {
                type: Sequelize.STRING(100),
                allowNull: false
            },
            weight: {
                type: Sequelize.DECIMAL(5, 2),
                allowNull: false,
                defaultValue: 0
            },
            max_score: {
                type: Sequelize.DECIMAL(10, 2),
                allowNull: false,
                defaultValue: 100
            },
            order_index: {
                type: Sequelize.INTEGER,
                defaultValue: 0
            },
            created_by: {
                type: Sequelize.UUID,
                references: {
                    model: 'users',
                    key: 'id'
                },
                onUpdate: 'CASCADE',
                onDelete: 'SET NULL'
            },
            created_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
            },
            updated_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
            }
        });

        // Create gradebook_grades table
        await queryInterface.createTable('gradebook_grades', {
            id: {
                type: Sequelize.UUID,
                defaultValue: Sequelize.UUIDV4,
                primaryKey: true
            },
            column_id: {
                type: Sequelize.UUID,
                allowNull: false,
                references: {
                    model: 'gradebook_columns',
                    key: 'id'
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE'
            },
            student_id: {
                type: Sequelize.UUID,
                allowNull: false,
                references: {
                    model: 'users',
                    key: 'id'
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE'
            },
            score: {
                type: Sequelize.DECIMAL(10, 2),
                allowNull: true
            },
            graded_by: {
                type: Sequelize.UUID,
                references: {
                    model: 'users',
                    key: 'id'
                },
                onUpdate: 'CASCADE',
                onDelete: 'SET NULL'
            },
            graded_at: {
                type: Sequelize.DATE
            },
            created_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
            },
            updated_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
            }
        });

        // Create unique index for column_id + student_id
        await queryInterface.addIndex('gradebook_grades', ['column_id', 'student_id'], {
            unique: true,
            name: 'unique_column_student'
        });

        // Create index for course lookup on columns
        await queryInterface.addIndex('gradebook_columns', ['course_id'], {
            name: 'idx_gradebook_columns_course'
        });
    },

    down: async (queryInterface, Sequelize) => {
        await queryInterface.dropTable('gradebook_grades');
        await queryInterface.dropTable('gradebook_columns');
    }
};
