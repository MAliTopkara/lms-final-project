-- LMS Database Creation Script
-- Run this in pgAdmin or psql

-- Create database
CREATE DATABASE lms_db
    WITH
    OWNER = postgres
    ENCODING = 'UTF8'
    LC_COLLATE = 'English_United States.1252'
    LC_CTYPE = 'English_United States.1252'
    TABLESPACE = pg_default
    CONNECTION LIMIT = -1;

-- Connect to the database
\c lms_db;

-- Verify connection
SELECT current_database();
