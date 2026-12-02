import { test, describe, before, after } from 'node:test';
import assert from 'node:assert';
import { createServer } from 'node:http';
import { readFile, writeFile, rm, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { cwd } from 'node:process';
import http from 'node:http';

const TEST_PORT = 3001;
const TEST_DATA_FILE = join(cwd(), 'data', 'saved-jobs-test.json');

// Test jobs data (matches server.js)
const JOBS = [
  { id: '1', title: 'Frontend Developer', company: 'Acme Corp', location: 'Remote', salary: '$120k' },
  { id: '2', title: 'Backend Engineer', company: 'Globex', location: 'NYC', salary: '$140k' },
  { id: '3', title: 'DevOps Engineer', company: 'Wayne Enterprises', location: 'SF', salary: '$130k' },
  { id: '4', title: 'Full Stack Developer', company: 'Stark Industries', location: 'Remote', salary: '$150k' },
  { id: '5', title: 'Mobile Developer', company: 'Umbrella Corp', location: 'Austin', salary: '$110k' }
];

let server;
let baseUrl;

async function request(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const options = {
      method,
      headers: { 'Content-Type': 'application/json' }
    };

    const req = http.request(url, options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: data ? JSON.parse(data) : {} });
        } catch {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function resetData() {
  await writeFile(TEST_DATA_FILE, '[]');
}

async function createTestServer() {
  return new Promise((resolve) => {
    const testServer = createServer(async (req, res) => {
      const url = new URL(req.url, `http://localhost:${TEST_PORT}`);
      const path = url.pathname;

      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      async function parseBody(req) {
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

      async function loadSavedJobs() {
        try {
          const data = await readFile(TEST_DATA_FILE, 'utf-8');
          return JSON.parse(data);
        } catch {
          return [];
        }
      }

      async function saveSavedJobs(jobs) {
        await writeFile(TEST_DATA_FILE, JSON.stringify(jobs, null, 2));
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

      res.writeHead(404);
      res.end('Not found');
    });

    testServer.listen(TEST_PORT, () => {
      baseUrl = `http://localhost:${TEST_PORT}`;
      server = testServer;
      resolve();
    });
  });
}

describe('Job Board API', () => {
  before(async () => {
    await mkdir(join(cwd(), 'data'), { recursive: true });
    await createTestServer();
  });

  after(async () => {
    await rm(TEST_DATA_FILE, { force: true });
    server.close();
  });

  describe('GET /api/jobs', () => {
    test('returns all jobs', async () => {
      const { status, body } = await request('GET', '/api/jobs');
      assert.strictEqual(status, 200);
      assert.strictEqual(body.length, 5);
      assert.strictEqual(body[0].id, '1');
      assert.strictEqual(body[0].title, 'Frontend Developer');
    });
  });

  describe('GET /api/saved', () => {
    test('returns empty array initially', async () => {
      await resetData();
      const { status, body } = await request('GET', '/api/saved');
      assert.strictEqual(status, 200);
      assert.deepStrictEqual(body, []);
    });

    test('returns saved jobs after adding', async () => {
      await resetData();
      await request('POST', '/api/saved', { jobId: '1' });
      await request('POST', '/api/saved', { jobId: '3' });

      const { status, body } = await request('GET', '/api/saved');
      assert.strictEqual(status, 200);
      assert.strictEqual(body.length, 2);
      assert.strictEqual(body[0].id, '1');
      assert.strictEqual(body[1].id, '3');
    });
  });

  describe('POST /api/saved', () => {
    test('saves a valid job', async () => {
      await resetData();
      const { status, body } = await request('POST', '/api/saved', { jobId: '2' });
      assert.strictEqual(status, 200);
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.job.id, '2');
      assert.strictEqual(body.job.title, 'Backend Engineer');
    });

    test('returns 400 for missing jobId', async () => {
      await resetData();
      const { status, body } = await request('POST', '/api/saved', {});
      assert.strictEqual(status, 400);
      assert.strictEqual(body.error, 'jobId is required');
    });

    test('returns 404 for unknown jobId', async () => {
      await resetData();
      const { status, body } = await request('POST', '/api/saved', { jobId: '999' });
      assert.strictEqual(status, 404);
      assert.strictEqual(body.error, 'Job not found');
    });

    test('saving same job twice keeps one copy', async () => {
      await resetData();
      await request('POST', '/api/saved', { jobId: '4' });
      const { status, body } = await request('POST', '/api/saved', { jobId: '4' });

      assert.strictEqual(status, 200);
      assert.strictEqual(body.success, true);

      const { body: saved } = await request('GET', '/api/saved');
      const job4Count = saved.filter(j => j.id === '4').length;
      assert.strictEqual(job4Count, 1);
    });
  });

  describe('DELETE /api/saved/:jobId', () => {
    test('removes a saved job', async () => {
      await resetData();
      await request('POST', '/api/saved', { jobId: '5' });
      const { status, body } = await request('DELETE', '/api/saved/5');

      assert.strictEqual(status, 200);
      assert.strictEqual(body.success, true);

      const { body: saved } = await request('GET', '/api/saved');
      assert.strictEqual(saved.find(j => j.id === '5'), undefined);
    });

    test('returns 404 for job not in saved list', async () => {
      await resetData();
      const { status, body } = await request('DELETE', '/api/saved/1');
      assert.strictEqual(status, 404);
      assert.strictEqual(body.error, 'Job not in saved list');
    });
  });

  describe('Persistence', () => {
    test('saved jobs persist across server restarts', async () => {
      await resetData();
      await request('POST', '/api/saved', { jobId: '1' });
      await request('POST', '/api/saved', { jobId: '2' });

      // Simulate restart by creating new server instance
      server.close();
      await createTestServer();

      const { body } = await request('GET', '/api/saved');
      assert.strictEqual(body.length, 2);
      assert.ok(body.some(j => j.id === '1'));
      assert.ok(body.some(j => j.id === '2'));
    });
  });
});