// Seeds lecture note pages into the UNPAUSE Learning & Operations workspace.
// Run from the project root: node scripts/seed-lecture-notes.mjs
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';

const db = new DatabaseSync('./data/unpause.sqlite');

const WORKSPACE_ID = '6abda8f1-2bc9-4a80-a219-187d7fc446cb';
const SPACE_ID = 'd7101f94-aa04-4270-8e45-8d70c5d4eda1';
const USER_ID = 'b1561181-9e68-45b1-a500-4591c64fdbb1';
const NOW = new Date().toISOString().replace('T', ' ').slice(0, 23);

function block(type, content, attrs = '') {
  const id = randomUUID().slice(0, 8);
  return `<${type} data-block-id="${id}"${attrs}>${content}</${type}>`;
}
function p(text) { return block('p', text); }
function h2(text) { return block('h2', text); }
function h3(text) { return block('h3', text); }
function task(text, done = false) {
  return `<li data-type="taskItem" data-block-id="${randomUUID().slice(0,8)}" data-checked="${done}"><label><input type="checkbox"${done ? ' checked' : ''}></label><div>${p(text)}</div></li>`;
}
function tasks(...items) { return `<ul data-block-id="${randomUUID().slice(0,8)}" data-type="taskList">${items.join('')}</ul>`; }
function callout(html) { return `<aside data-block-id="${randomUUID().slice(0,8)}" data-callout="true">${html}</aside>`; }
function tableHtml(rows) {
  const cells = rows.map((r, i) =>
    `<tr>${r.map(c => i === 0 ? `<th>${p(c)}</th>` : `<td>${p(c)}</td>`).join('')}</tr>`
  ).join('');
  return `<table data-block-id="${randomUUID().slice(0,8)}"><tbody>${cells}</tbody></table>`;
}

const lectureNotes = [
  {
    title: 'Lecture notes — Introduction to Computer Science',
    html:
      h2('Topic') +
      p('Foundations of computing: binary, logic gates, algorithms and data structures.') +
      h2('Key points') +
      tasks(
        task('Binary is base-2; computers represent everything as 0s and 1s.', true),
        task('Logic gates (AND, OR, NOT) are the building blocks of all circuits.', true),
        task('An algorithm is a finite, deterministic sequence of steps.'),
        task('Big-O notation measures how runtime scales with input size.'),
      ) +
      h2('Definitions & terms') +
      tableHtml([
        ['Term', 'Definition'],
        ['Bit', 'The smallest unit of data — 0 or 1.'],
        ['Byte', '8 bits, representing values 0–255.'],
        ['Algorithm', 'A step-by-step procedure to solve a problem.'],
        ['Complexity', 'How resources (time/space) grow with input size.'],
      ]) +
      h2('Questions & gaps') +
      tasks(
        task('Why does floating-point arithmetic lose precision?'),
        task('What is the difference between a stack and a queue?'),
      ) +
      h2('Follow-up') +
      callout(p('Read chapters 1–3 of "Introduction to Algorithms" (CLRS). Try implementing a binary search.')),
  },
  {
    title: 'Lecture notes — Data Structures',
    html:
      h2('Topic') +
      p('Arrays, linked lists, trees, hash maps — when to use which and why.') +
      h2('Key points') +
      tasks(
        task('Arrays offer O(1) random access; insertion and deletion are O(n).', true),
        task('Linked lists make insertion/deletion cheap but random access O(n).', true),
        task('A binary search tree keeps elements sorted for O(log n) operations.'),
        task('Hash maps give O(1) average-case lookup with a good hash function.'),
      ) +
      h2('Definitions & terms') +
      tableHtml([
        ['Term', 'Definition'],
        ['Array', 'Contiguous block of memory, fixed or dynamic size.'],
        ['Node', 'An element of a linked structure holding a value and pointer(s).'],
        ['Hash collision', 'Two keys mapping to the same bucket.'],
        ['Balanced tree', 'A tree whose height stays O(log n) after insertions.'],
      ]) +
      h2('Questions & gaps') +
      tasks(
        task('How does a hash table resize? What is the load factor?'),
        task('When should I prefer a balanced BST over a hash map?'),
      ) +
      h2('Follow-up') +
      callout(p('Implement a hash map with open addressing. Compare to separate chaining.')),
  },
  {
    title: 'Lecture notes — Operating Systems',
    html:
      h2('Topic') +
      p('Process management, memory, file systems and concurrency primitives.') +
      h2('Key points') +
      tasks(
        task('The OS multiplexes CPU time between processes using scheduling algorithms.', true),
        task('Virtual memory lets each process believe it owns the full address space.', true),
        task('A mutex prevents two threads from entering a critical section simultaneously.'),
        task('Deadlock arises when processes wait for resources held by each other.'),
      ) +
      h2('Definitions & terms') +
      tableHtml([
        ['Term', 'Definition'],
        ['Process', 'A running program with its own memory and state.'],
        ['Thread', 'A unit of execution sharing memory within a process.'],
        ['Semaphore', 'A counter used for signalling between threads.'],
        ['Page fault', 'A memory access that triggers loading a page from disk.'],
      ]) +
      h2('Questions & gaps') +
      tasks(
        task('What is the difference between a process and a thread in Linux?'),
        task('How does the kernel avoid priority inversion?'),
      ) +
      h2('Follow-up') +
      callout(p('Read "The Little Book of Semaphores". Write a producer-consumer program using pthreads.')),
  },
  {
    title: 'Lecture notes — Databases',
    html:
      h2('Topic') +
      p('Relational databases, SQL, transactions, indexes and normalisation.') +
      h2('Key points') +
      tasks(
        task('SQL SELECT, JOIN, GROUP BY and WHERE cover most query patterns.', true),
        task('ACID guarantees (Atomicity, Consistency, Isolation, Durability) keep data safe.', true),
        task('Indexes speed up reads at the cost of write overhead and storage.'),
        task('3NF normalisation removes redundancy; denormalisation trades it for read speed.'),
      ) +
      h2('Definitions & terms') +
      tableHtml([
        ['Term', 'Definition'],
        ['Primary key', 'A column (or set) that uniquely identifies each row.'],
        ['Foreign key', 'A reference to a primary key in another table.'],
        ['Transaction', 'A sequence of operations that all commit or all roll back.'],
        ['Index', 'A data structure (often B-tree) that speeds up lookups.'],
      ]) +
      h2('Questions & gaps') +
      tasks(
        task('What is a covering index?'),
        task('When should I use a NoSQL database instead of SQL?'),
      ) +
      h2('Follow-up') +
      callout(p('Practise window functions and CTEs. Set up a local PostgreSQL instance and try EXPLAIN ANALYZE.')),
  },
  {
    title: 'Lecture notes — Web Development',
    html:
      h2('Topic') +
      p('HTTP, HTML/CSS, JavaScript fundamentals, REST APIs and security basics.') +
      h2('Key points') +
      tasks(
        task('HTTP is stateless; cookies and tokens maintain sessions across requests.', true),
        task('The DOM is a tree of nodes; JavaScript can read and mutate it.', true),
        task('A REST API exposes resources via URLs and HTTP methods (GET, POST, PUT, DELETE).'),
        task('XSS and CSRF are the most common web vulnerabilities to understand first.'),
      ) +
      h2('Definitions & terms') +
      tableHtml([
        ['Term', 'Definition'],
        ['DNS', 'Maps a domain name to an IP address.'],
        ['CORS', 'Browser policy controlling cross-origin resource sharing.'],
        ['JWT', 'A signed token used to prove identity without a session lookup.'],
        ['TLS', 'Encrypts data between client and server (the "S" in HTTPS).'],
      ]) +
      h2('Questions & gaps') +
      tasks(
        task('What is the difference between authentication and authorisation?'),
        task('How does HTTP/2 multiplexing improve performance?'),
      ) +
      h2('Follow-up') +
      callout(p('Build a small REST API with authentication. Add rate limiting and input validation.')),
  },
];

// Check if lecture notes already exist
const existing = db.prepare("SELECT title FROM pages WHERE space_id = ? AND title LIKE 'Lecture notes%' AND deleted_at IS NULL").all(SPACE_ID);
if (existing.length > 0) {
  console.log('Lecture notes already exist:', existing.map(r => r.title).join(', '));
  console.log('Skipping seeding. Delete existing pages first if you want to re-seed.');
  db.close();
  process.exit(0);
}

// Get max position in this space to append after existing pages
const maxPos = db.prepare("SELECT MAX(position) as pos FROM pages WHERE space_id = ? AND deleted_at IS NULL").get(SPACE_ID);
let position = (maxPos?.pos ?? 0) + 1;

const insertPage = db.prepare(`
  INSERT INTO pages (id, workspace_id, space_id, parent_id, title, kind, position, created_by, updated_at, created_at)
  VALUES (?, ?, ?, NULL, ?, 'document', ?, ?, ?, ?)
`);
const insertDoc = db.prepare(`
  INSERT INTO documents (page_id, state, html, updated_at)
  VALUES (?, 'server', ?, ?)
`);

for (const note of lectureNotes) {
  const pageId = randomUUID();
  insertPage.run(pageId, WORKSPACE_ID, SPACE_ID, note.title, position, USER_ID, NOW, NOW);
  insertDoc.run(pageId, note.html, NOW);
  position += 1;
  console.log(`Created: ${note.title} (${pageId})`);
}

db.close();
console.log(`Done. ${lectureNotes.length} lecture note pages added to UNPAUSE Learning & Operations.`);
