// Job Board Client Application

const API_BASE = '/api';

let jobs = [];
let savedJobs = [];

const jobsList = document.getElementById('jobs-list');
const savedList = document.getElementById('saved-list');
const savedEmpty = document.getElementById('saved-empty');

async function fetchJobs() {
  try {
    const res = await fetch(`${API_BASE}/jobs`);
    jobs = await res.json();
    renderJobs();
  } catch (e) {
    showToast('Failed to load jobs', 'error');
  }
}

async function fetchSavedJobs() {
  try {
    const res = await fetch(`${API_BASE}/saved`);
    savedJobs = await res.json();
    renderSavedJobs();
  } catch (e) {
    showToast('Failed to load saved jobs', 'error');
  }
}

async function saveJob(jobId) {
  try {
    const res = await fetch(`${API_BASE}/saved`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId })
    });
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || 'Failed to save job');
    }

    showToast('Job saved!', 'success');
    await fetchSavedJobs();
  } catch (e) {
    showToast(e.message, 'error');
  }
}

async function removeSavedJob(jobId) {
  try {
    const res = await fetch(`${API_BASE}/saved/${jobId}`, {
      method: 'DELETE'
    });
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || 'Failed to remove job');
    }

    showToast('Job removed from saved', 'success');
    await fetchSavedJobs();
  } catch (e) {
    showToast(e.message, 'error');
  }
}

function createJobCard(job, isSaved = false) {
  const card = document.createElement('li');
  card.className = 'job-card';
  card.dataset.jobId = job.id;

  const isAlreadySaved = isSaved || savedJobs.some(j => j.id === job.id);

  card.innerHTML = `
    <div class="job-header">
      <div>
        <div class="job-title">${escapeHtml(job.title)}</div>
        <div class="job-company">${escapeHtml(job.company)}</div>
      </div>
      ${isAlreadySaved ? '<span class="saved-badge">Saved</span>' : ''}
    </div>
    <div class="job-meta">
      <span>📍 ${escapeHtml(job.location)}</span>
      <span>💰 ${escapeHtml(job.salary)}</span>
    </div>
    <div class="job-actions">
      ${isAlreadySaved
        ? `<button class="btn btn-danger btn-remove" data-job-id="${job.id}">Remove</button>`
        : `<button class="btn btn-primary btn-save" data-job-id="${job.id}">Save</button>`
      }
    </div>
  `;

  return card;
}

function renderJobs() {
  jobsList.innerHTML = '';
  jobs.forEach(job => {
    const card = createJobCard(job);
    jobsList.appendChild(card);
  });
  attachEventListeners();
}

function renderSavedJobs() {
  savedList.innerHTML = '';

  if (savedJobs.length === 0) {
    savedEmpty.hidden = false;
  } else {
    savedEmpty.hidden = true;
    savedJobs.forEach(job => {
      const card = createJobCard(job, true);
      savedList.appendChild(card);
    });
  }
  attachEventListeners();
}

function attachEventListeners() {
  // Save buttons
  document.querySelectorAll('.btn-save').forEach(btn => {
    btn.onclick = () => saveJob(btn.dataset.jobId);
  });

  // Remove buttons
  document.querySelectorAll('.btn-remove').forEach(btn => {
    btn.onclick = () => removeSavedJob(btn.dataset.jobId);
  });
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function showToast(message, type = 'success') {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);

  requestAnimationFrame(() => toast.classList.add('show'));

  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// Initialize
async function init() {
  await Promise.all([fetchJobs(), fetchSavedJobs()]);
}

init();