/**
 * CodeCraftHub - Personal Learning Tracker API
 * ============================================
 * A simple REST API to manage courses you want to learn.
 * Data is stored in a JSON file (no database required).
 */

// ========== IMPORT REQUIRED MODULES ==========
const express = require('express');           // Web framework for building APIs
const fs = require('fs');                     // File System module to read/write files
const path = require('path');                 // Helps build cross-platform file paths

// ========== INITIALIZE EXPRESS APP ==========
const app = express();
const PORT = 5000;                            // Server will run on this port

// ========== MIDDLEWARE ==========
// This tells Express to automatically parse JSON in request bodies
app.use(express.json());

// ========== CONSTANTS ==========
// Full path to our "database" file (courses.json)
const DATA_FILE = path.join(__dirname, 'courses.json');

// Valid status values - only these three are allowed
const VALID_STATUSES = ['Not Started', 'In Progress', 'Completed'];

// Regex pattern to validate date format YYYY-MM-DD
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

// ========== HELPER FUNCTIONS ==========

/**
 * Ensures courses.json exists. If not, creates an empty one.
 * This runs once when the server starts.
 */
function initializeDataFile() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      // File doesn't exist — create it with an empty array
      fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2), 'utf-8');
      console.log('✅ Created new courses.json file');
    }
  } catch (error) {
    console.error('❌ Error initializing data file:', error.message);
    process.exit(1); // Stop the server if we can't create the file
  }
}

/**
 * Reads all courses from courses.json
 * @returns {Array} Array of course objects
 */
function readCourses() {
  try {
    const data = fs.readFileSync(DATA_FILE, 'utf-8');
    // If file is empty, return empty array; otherwise parse the JSON
    return data.trim() ? JSON.parse(data) : [];
  } catch (error) {
    console.error('❌ Error reading courses file:', error.message);
    throw new Error('Failed to read courses data');
  }
}

/**
 * Writes the courses array back to courses.json
 * @param {Array} courses - Array of course objects
 */
function writeCourses(courses) {
  try {
    // JSON.stringify with 'null, 2' makes the file nicely formatted (pretty-printed)
    fs.writeFileSync(DATA_FILE, JSON.stringify(courses, null, 2), 'utf-8');
  } catch (error) {
    console.error('❌ Error writing courses file:', error.message);
    throw new Error('Failed to save courses data');
  }
}

/**
 * Generates the next available ID by finding the highest existing ID + 1
 * @param {Array} courses - Array of existing courses
 * @returns {Number} The next ID to use
 */
function generateNextId(courses) {
  if (courses.length === 0) return 1;
  // Find the maximum id in the array, then add 1
  const maxId = Math.max(...courses.map(course => course.id));
  return maxId + 1;
}

/**
 * Validates course data for required fields and correct formats
 * @param {Object} data - The course data to validate
 * @param {Boolean} isUpdate - If true, allows partial data (for PUT requests)
 * @returns {Object} { valid: Boolean, error: String }
 */
function validateCourseData(data, isUpdate = false) {
  const { name, description, target_date, status } = data;

  // For new courses (POST), all fields are required
  if (!isUpdate) {
    if (!name || typeof name !== 'string' || name.trim() === '') {
      return { valid: false, error: 'Field "name" is required and must be a non-empty string' };
    }
    if (!description || typeof description !== 'string' || description.trim() === '') {
      return { valid: false, error: 'Field "description" is required and must be a non-empty string' };
    }
    if (!target_date) {
      return { valid: false, error: 'Field "target_date" is required (format: YYYY-MM-DD)' };
    }
    if (!status) {
      return { valid: false, error: 'Field "status" is required' };
    }
  }

  // Validate target_date format if it was provided
  if (target_date !== undefined) {
    if (!DATE_REGEX.test(target_date)) {
      return { valid: false, error: 'Field "target_date" must be in format YYYY-MM-DD' };
    }
    // Check if it's an actual valid date (e.g., reject 2025-13-45)
    const dateObj = new Date(target_date);
    if (isNaN(dateObj.getTime())) {
      return { valid: false, error: 'Field "target_date" is not a valid date' };
    }
  }

  // Validate status value if it was provided
  if (status !== undefined && !VALID_STATUSES.includes(status)) {
    return {
      valid: false,
      error: `Field "status" must be one of: ${VALID_STATUSES.join(', ')}`
    };
  }

  return { valid: true };
}

// ========== ROUTES ==========

/**
 * Welcome route - confirms the server is running
 */
app.get('/', (req, res) => {
  res.json({
    message: '🚀 Welcome to CodeCraftHub API',
    endpoints: {
      'GET /api/courses': 'Get all courses',
      'GET /api/courses/:id': 'Get a specific course',
      'POST /api/courses': 'Add a new course',
      'PUT /api/courses/:id': 'Update a course',
      'DELETE /api/courses/:id': 'Delete a course'
    }
  });
});

/**
 * POST /api/courses
 * Creates a new course
 */
app.post('/api/courses', (req, res) => {
  try {
    // Validate the incoming data
    const validation = validateCourseData(req.body, false);
    if (!validation.valid) {
      // 400 = Bad Request (the client sent invalid data)
      return res.status(400).json({ error: validation.error });
    }

    // Read existing courses
    const courses = readCourses();

    // Build the new course object
    const newCourse = {
      id: generateNextId(courses),
      name: req.body.name.trim(),
      description: req.body.description.trim(),
      target_date: req.body.target_date,
      status: req.body.status,
      created_at: new Date().toISOString()  // Current timestamp in ISO format
    };

    // Add the new course and save back to file
    courses.push(newCourse);
    writeCourses(courses);

    // 201 = Created (resource was successfully created)
    res.status(201).json({
      message: 'Course created successfully',
      course: newCourse
    });
  } catch (error) {
    // 500 = Internal Server Error (something went wrong on our side)
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/courses
 * Returns all courses
 */
app.get('/api/courses', (req, res) => {
  try {
    const courses = readCourses();
    res.status(200).json({
      count: courses.length,
      courses: courses
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/courses/:id
 * Returns a specific course by ID
 */
app.get('/api/courses/:id', (req, res) => {
  try {
    // URL params are always strings - convert to number for comparison
    const courseId = parseInt(req.params.id, 10);

    // Validate that the ID is actually a number
    if (isNaN(courseId)) {
      return res.status(400).json({ error: 'Course ID must be a valid number' });
    }

    const courses = readCourses();
    const course = courses.find(c => c.id === courseId);

    if (!course) {
      // 404 = Not Found
      return res.status(404).json({ error: `Course with ID ${courseId} not found` });
    }

    res.status(200).json({ course });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * PUT /api/courses/:id
 * Updates an existing course (partial updates allowed)
 */
app.put('/api/courses/:id', (req, res) => {
  try {
    const courseId = parseInt(req.params.id, 10);

    if (isNaN(courseId)) {
      return res.status(400).json({ error: 'Course ID must be a valid number' });
    }

    // Validate the update data (allowing partial updates)
    const validation = validateCourseData(req.body, true);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const courses = readCourses();
    const courseIndex = courses.findIndex(c => c.id === courseId);

    if (courseIndex === -1) {
      return res.status(404).json({ error: `Course with ID ${courseId} not found` });
    }

    // Merge existing course with new data
    // We preserve id and created_at; everything else can be updated
    const updatedCourse = {
      ...courses[courseIndex],
      ...req.body,
      id: courses[courseIndex].id,                  // Never allow ID to change
      created_at: courses[courseIndex].created_at   // Preserve original timestamp
    };

    // Trim string fields if they were updated
    if (updatedCourse.name) updatedCourse.name = updatedCourse.name.trim();
    if (updatedCourse.description) updatedCourse.description = updatedCourse.description.trim();

    courses[courseIndex] = updatedCourse;
    writeCourses(courses);

    res.status(200).json({
      message: 'Course updated successfully',
      course: updatedCourse
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * DELETE /api/courses/:id
 * Removes a course by ID
 */
app.delete('/api/courses/:id', (req, res) => {
  try {
    const courseId = parseInt(req.params.id, 10);

    if (isNaN(courseId)) {
      return res.status(400).json({ error: 'Course ID must be a valid number' });
    }

    const courses = readCourses();
    const courseIndex = courses.findIndex(c => c.id === courseId);

    if (courseIndex === -1) {
      return res.status(404).json({ error: `Course with ID ${courseId} not found` });
    }

    // Remove the course from the array (splice returns an array of removed items)
    const deletedCourse = courses.splice(courseIndex, 1)[0];
    writeCourses(courses);

    res.status(200).json({
      message: 'Course deleted successfully',
      course: deletedCourse
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========== 404 HANDLER ==========
// Catches any request to undefined routes
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found` });
});

// ========== GLOBAL ERROR HANDLER ==========
// Catches any errors that weren't handled in route handlers
app.use((err, req, res, next) => {
  console.error('❌ Unexpected error:', err.message);
  res.status(500).json({ error: 'Something went wrong on the server' });
});

// ========== START THE SERVER ==========
initializeDataFile(); // Make sure courses.json exists before starting

app.listen(PORT, () => {
  console.log(`\n🚀 CodeCraftHub server running at http://localhost:${PORT}`)
});