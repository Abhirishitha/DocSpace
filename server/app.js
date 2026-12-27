import express from 'express';

export const USERS = ['asha', 'ben', 'chitra'];
const EMPTY = { type: 'doc', content: [{ type: 'paragraph' }] };

export async function connect(url) {
  let db;
  if (url) {
    const { default: pg } = await import('pg');
    db = new pg.Pool({ connectionString: url });
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    db = new PGlite(process.env.DATA_DIR);
  }
  await db.query(`CREATE TABLE IF NOT EXISTS docs (id serial PRIMARY KEY, owner text NOT NULL,
    title text NOT NULL, content jsonb NOT NULL, updated_at timestamptz DEFAULT now())`);
  await db.query(`CREATE TABLE IF NOT EXISTS shares (doc_id int REFERENCES docs(id),
    username text, PRIMARY KEY (doc_id, username))`);
  return db;
}

// Headings and lists only; everything else becomes plain paragraphs.
export function toDoc(text, markdown) {
  const out = [];
  const para = t => ({ type: 'paragraph', content: t ? [{ type: 'text', text: t }] : [] });
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const h = markdown && line.match(/^(#{1,3})\s+(.*\S)/);
    const li = markdown && line.match(/^(?:[-*]|(\d+)\.)\s+(.*\S)/);
    if (h) out.push({ type: 'heading', attrs: { level: h[1].length }, content: para(h[2]).content });
    else if (li) {
      const type = li[1] ? 'orderedList' : 'bulletList';
      if (out.at(-1)?.type !== type) out.push({ type, content: [] });
      out.at(-1).content.push({ type: 'listItem', content: [para(li[2])] });
    } else out.push(para(line));
  }
  return out.length ? { type: 'doc', content: out } : EMPTY;
}

export function createApp(db) {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
  const route = fn => (req, res, next) => fn(req, res).catch(next);
  const user = req => USERS.includes(req.get('x-user')) ? req.get('x-user') : fail(401, 'Choose a user.');
  const title = t => typeof t === 'string' && t.trim() && t.length <= 200 ? t.trim() : fail(400, 'Title must be 1 to 200 characters.');
  const find = async (req) => {
    const id = Number(req.params.id), me = user(req);
    if (!Number.isInteger(id) || id < 1 || id > 2147483647) fail(404, 'Document not found.');
    const { rows: [doc] } = await db.query('SELECT * FROM docs WHERE id=$1', [id]);
    if (!doc) fail(404, 'Document not found.');
    if (doc.owner !== me) {
      const { rows } = await db.query('SELECT 1 FROM shares WHERE doc_id=$1 AND username=$2', [id, me]);
      if (!rows.length) fail(403, 'You do not have access to this document.');
    }
    return doc;
  };
  const insert = async (owner, name, content) => (await db.query(
    'INSERT INTO docs (owner,title,content) VALUES ($1,$2,$3) RETURNING *', [owner, name, JSON.stringify(content)])).rows[0];

  app.get('/api/users', (req, res) => res.json(USERS));
  app.get('/api/docs', route(async (req, res) => res.json((await db.query(
    `SELECT id,title,owner FROM docs d WHERE owner=$1 OR EXISTS
     (SELECT 1 FROM shares s WHERE s.doc_id=d.id AND s.username=$1) ORDER BY updated_at DESC`, [user(req)])).rows)));
  app.post('/api/docs', route(async (req, res) => res.status(201).json(await insert(user(req), 'Untitled document', EMPTY))));
  app.post('/api/import', route(async (req, res) => {
    const me = user(req), { filename, text } = req.body;
    if (typeof filename !== 'string' || !/\.(txt|md)$/i.test(filename)) fail(400, 'Only .txt and .md files are supported.');
    if (typeof text !== 'string' || text.length > 200000) fail(400, 'File must be under 200,000 characters.');
    const name = filename.replace(/\.\w+$/, '').slice(0, 200) || 'Imported document';
    res.status(201).json(await insert(me, name, toDoc(text, /\.md$/i.test(filename))));
  }));
  app.get('/api/docs/:id', route(async (req, res) => res.json(await find(req))));
  app.put('/api/docs/:id', route(async (req, res) => {
    const doc = await find(req), { content } = req.body;
    if (content?.type !== 'doc') fail(400, 'Invalid document content.');
    await db.query('UPDATE docs SET title=$1, content=$2, updated_at=now() WHERE id=$3',
      [title(req.body.title), JSON.stringify(content), doc.id]);
    res.json({ ok: true });
  }));
  app.post('/api/docs/:id/share', route(async (req, res) => {
    const doc = await find(req), who = req.body.username;
    if (doc.owner !== user(req)) fail(403, 'Only the owner can share.');
    if (!USERS.includes(who) || who === doc.owner) fail(400, 'Choose another user.');
    await db.query('INSERT INTO shares VALUES ($1,$2) ON CONFLICT DO NOTHING', [doc.id, who]);
    res.json({ ok: true });
  }));
  app.use(express.static('dist'));
  app.use((err, req, res, next) => {
    if (!err.status) console.error(err);
    res.status(err.status || 500).json({ error: err.status ? err.message : 'Something went wrong. Try again.' });
  });
  return app;
}
