import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { cwd } from 'node:process';

const PORT = 3000;
const DATA_FILE = join(cwd(), 'data', 'saved-jobs.json');
const JOBS_FILE = join(cwd(), 'data', 'jobs.json');

// Sample jobs data
const JOBS = [
  { id: '1', title: 'Frontend Developer', company: 'Acme Corp', location: 'Remote', salary: '$120k' },
  { id: '2', title: 'Backend Engineer', company: 'Globex', location: 'NYC', salary: '$140k' },
  { id: '3', title: 'DevOps Engineer', company: 'Wayne Enterprises', location: 'SF', salary: '$130k' },
  { id: '4', title: 'Full Stack Developer', company: 'Stark Industries', location: 'Remote', salary: '$150k' },
  { id: '5', title: 'Mobile Developer', company: 'Umbrella Corp', location: 'Austin', salary: '$110k' }
];

async function loadSavedJobs() {
  try {
    const data = await readFile(DATA_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

async function saveSavedJobs(jobs) {
  await writeFile(DATA_FILE, JSON.stringify(jobs, null, 2));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
  });
}

async function handleRequest(req, res) {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const path = url.pathname;

  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // API Routes
  if (path === '/api/jobs' && req.method === 'GET') {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(JOBS));
    return;
  }

  if (path === '/api/saved' && req.method === 'GET') {
    const saved = await loadSavedJobs();
    const savedJobs = JOBS.filter(job => saved.includes(job.id));
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(savedJobs));
    return;
  }

  if (path === '/api/saved' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      const { jobId } = body;

      if (!jobId) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'jobId is required' }));
        return;
      }

      const job = JOBS.find(j => j.id === jobId);
      if (!job) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Job not found' }));
        return;
      }

      const saved = await loadSavedJobs();
      if (!saved.includes(jobId)) {
        saved.push(jobId);
        await saveSavedJobs(saved);
      }

      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ success: true, job }));
      return;
    } catch (e) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid request' }));
      return;
    }
  }

  if (path.startsWith('/api/saved/') && req.method === 'DELETE') {
    const jobId = path.split('/api/saved/')[1];
    const saved = await loadSavedJobs();
    const index = saved.indexOf(jobId);

    if (index === -1) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Job not in saved list' }));
      return;
    }

    saved.splice(index, 1);
    await saveSavedJobs(saved);

    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ success: true }));
    return;
  }

  // Static file serving
  let filePath = path === '/' ? '/public/index.html' : `/public${path}`;
  const fullPath = join(cwd(), filePath);

  try {
    const content = await readFile(fullPath);
    const ext = extname(fullPath);
    const types = {
      '.html': 'text/html',
      '.css': 'text/css',
      '.js': 'application/javascript',
      '.json': 'application/json'
    };
    res.setHeader('Content-Type', types[ext] || 'text/plain');
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
}

const server = createServer(handleRequest);

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});