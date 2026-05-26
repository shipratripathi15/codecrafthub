//import './styles.css';

const API_URL = 'http://localhost:5000/api/courses';

const statusClasses = {
    'Not Started': 'status-not-started',
    'In Progress': 'status-in-progress',
    'Completed': 'status-completed'
};

let courses = [];
let editingId = null;

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type} show`;
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

function showLoading() {
    document.getElementById('coursesContainer').innerHTML = `
        <div class="loading">
            <div class="spinner"></div>
            <p>Loading courses...</p>
        </div>
    `;
}

function showEmptyState() {
    document.getElementById('coursesContainer').innerHTML = `
        <div class="empty-state">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path>
            </svg>
            <h3>No courses yet</h3>
            <p>Add your first course to get started!</p>
        </div>
    `;
}

function renderCourses() {
    if (courses.length === 0) {
        showEmptyState();
        return;
    }

    const container = document.getElementById('coursesContainer');
    container.innerHTML = '<div class="courses-grid"></div>';
    const grid = container.querySelector('.courses-grid');

    courses.forEach(course => {
        const isEditing = editingId === course.id;
        const card = document.createElement('div');
        card.className = `course-card ${isEditing ? 'editing' : ''}`;
        card.dataset.id = course.id;

        if (isEditing) {
            card.innerHTML = `
                <form class="edit-form" onsubmit="saveEdit(event, ${course.id})">
                    <input type="text" class="course-name-input" name="name" value="${escapeHtml(course.name)}" required>
                    <textarea class="course-description-input" name="description" required>${escapeHtml(course.description)}</textarea>
                    <div class="edit-row">
                        <label>Target Date:</label>
                        <input type="date" name="target_date" value="${course.target_date}" required>
                    </div>
                    <div class="edit-row">
                        <label>Status:</label>
                        <select name="status" required>
                            <option value="Not Started" ${course.status === 'Not Started' ? 'selected' : ''}>Not Started</option>
                            <option value="In Progress" ${course.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
                            <option value="Completed" ${course.status === 'Completed' ? 'selected' : ''}>Completed</option>
                        </select>
                    </div>
                    <div class="course-actions">
                        <button type="submit" class="btn btn-success">Save</button>
                        <button type="button" class="btn btn-secondary" onclick="cancelEdit()">Cancel</button>
                    </div>
                </form>
            `;
        } else {
            card.innerHTML = `
                <div class="course-header">
                    <h3 class="course-name">${escapeHtml(course.name)}</h3>
                    <span class="status-badge ${statusClasses[course.status] || ''}">${course.status}</span>
                </div>
                <p class="course-description">${escapeHtml(course.description)}</p>
                <div class="course-meta">
                    <div class="course-meta-item">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                            <line x1="16" y1="2" x2="16" y2="6"></line>
                            <line x1="8" y1="2" x2="8" y2="6"></line>
                            <line x1="3" y1="10" x2="21" y2="10"></line>
                        </svg>
                        <span>Target: ${formatDate(course.target_date)}</span>
                    </div>
                    <div class="course-meta-item">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="12" cy="12" r="10"></circle>
                            <polyline points="12 6 12 12 16 14"></polyline>
                        </svg>
                        <span>Created: ${formatDate(course.created_at)}</span>
                    </div>
                </div>
                <div class="course-actions">
                    <button class="btn btn-success" onclick="startEdit(${course.id})">Edit</button>
                    <button class="btn btn-danger" onclick="deleteCourse(${course.id})">Remove</button>
                </div>
            `;
        }

        grid.appendChild(card);
    });
}

async function fetchCourses() {
    showLoading();
    try {
        const response = await fetch(API_URL);
        if (!response.ok) throw new Error('Failed to fetch courses');
        courses = await response.json();
        renderCourses();
    } catch (error) {
        document.getElementById('coursesContainer').innerHTML = `
            <div class="empty-state">
                <p style="color: #EF4444;">Error: ${error.message}</p>
                <button class="btn btn-primary" onclick="fetchCourses()" style="margin-top: 16px;">Retry</button>
            </div>
        `;
    }
}

async function addCourse(event) {
    event.preventDefault();
    const form = event.target;
    const submitBtn = document.getElementById('submitBtn');
    const originalText = submitBtn.innerHTML;

    const name = form.name.value.trim();
    const description = form.description.value.trim();
    const target_date = form.target_date.value;
    const status = form.status.value;

    if (!name || !description || !target_date) {
        showToast('Please fill in all required fields', 'error');
        return;
    }

    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span>Adding...</span>';

    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, description, target_date, status })
        });

        if (!response.ok) throw new Error('Failed to add course');

        const newCourse = await response.json();
        courses.push(newCourse);
        renderCourses();
        form.reset();
        showToast('Course added successfully!', 'success');
    } catch (error) {
        showToast(error.message, 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

function startEdit(id) {
    editingId = id;
    renderCourses();
}

function cancelEdit() {
    editingId = null;
    renderCourses();
}

async function saveEdit(event, id) {
    event.preventDefault();
    const form = event.target;
    const formData = new FormData(form);

    const name = formData.get('name').trim();
    const description = formData.get('description').trim();
    const target_date = formData.get('target_date');
    const status = formData.get('status');

    if (!name || !description || !target_date) {
        showToast('Please fill in all required fields', 'error');
        return;
    }

    const card = form.closest('.course-card');
    const buttons = card.querySelectorAll('.btn');
    buttons.forEach(btn => btn.disabled = true);

    try {
        const response = await fetch(`${API_URL}/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, description, target_date, status })
        });

        if (!response.ok) throw new Error('Failed to update course');

        const updatedCourse = await response.json();
        const index = courses.findIndex(c => c.id === id);
        if (index !== -1) {
            courses[index] = updatedCourse;
        }
        editingId = null;
        renderCourses();
        showToast('Course updated successfully!', 'success');
    } catch (error) {
        showToast(error.message, 'error');
        buttons.forEach(btn => btn.disabled = false);
    }
}

async function deleteCourse(id) {
    if (!confirm('Are you sure you want to delete this course?')) return;

    const card = document.querySelector(`.course-card[data-id="${id}"]`);
    const buttons = card.querySelectorAll('.btn');
    buttons.forEach(btn => btn.disabled = true);

    try {
        const response = await fetch(`${API_URL}/${id}`, {
            method: 'DELETE'
        });

        if (!response.ok) throw new Error('Failed to delete course');

        courses = courses.filter(c => c.id !== id);
        renderCourses();
        showToast('Course deleted successfully!', 'success');
    } catch (error) {
        showToast(error.message, 'error');
        buttons.forEach(btn => btn.disabled = false);
    }
}

function init() {
    document.getElementById('app').innerHTML = `
        <div class="container">
            <header>
                <h1>CodeCraftHub: Your Learning Management Platform</h1>
                <p>Manage and track your learning journey</p>
            </header>

            <section class="form-section">
                <h2>Add New Course</h2>
                <form id="addCourseForm">
                    <div class="form-grid">
                        <div class="form-group">
                            <label for="courseName">Course Name *</label>
                            <input type="text" id="courseName" name="name" required placeholder="Enter course name">
                        </div>
                        <div class="form-group">
                            <label for="targetDate">Target Date *</label>
                            <input type="date" id="targetDate" name="target_date" required>
                        </div>
                        <div class="form-group">
                            <label for="courseStatus">Status *</label>
                            <select id="courseStatus" name="status" required>
                                <option value="Not Started">Not Started</option>
                                <option value="In Progress">In Progress</option>
                                <option value="Completed">Completed</option>
                            </select>
                        </div>
                        <div class="form-group full-width">
                            <label for="courseDescription">Description *</label>
                            <textarea id="courseDescription" name="description" required placeholder="Enter course description"></textarea>
                        </div>
                    </div>
                    <div class="form-actions">
                        <button type="submit" class="btn btn-primary" id="submitBtn">
                            <span>Add Course</span>
                        </button>
                    </div>
                </form>
            </section>

            <section class="courses-section">
                <h2>Your Courses</h2>
                <div id="coursesContainer">
                    <div class="loading">
                        <div class="spinner"></div>
                        <p>Loading courses...</p>
                    </div>
                </div>
            </section>
        </div>
        <div id="toast" class="toast"></div>
    `;

    document.getElementById('addCourseForm').addEventListener('submit', addCourse);

    window.startEdit = startEdit;
    window.cancelEdit = cancelEdit;
    window.saveEdit = saveEdit;
    window.deleteCourse = deleteCourse;
    window.fetchCourses = fetchCourses;

    fetchCourses();
}

init();
