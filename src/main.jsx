import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import './style.css';

async function api(user, path, method = 'GET', body) {
  const res = await fetch('/api' + path, { method, headers: { 'x-user': user, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed. Try a smaller file or reload.');
  return data;
}

function Editor({ user, doc, onSaved, setDirty, run }) {
  const [title, setTitle] = useState(doc.title);
  const [status, setStatus] = useState('Saved');
  const changed = () => { setStatus('Unsaved changes'); setDirty(true); };
  const editor = useEditor({ extensions: [StarterKit, Underline], content: doc.content, onUpdate: changed });
  if (!editor) return null;
  const save = () => run(async () => {
    const sent = JSON.stringify(editor.getJSON());
    await api(user, `/docs/${doc.id}`, 'PUT', { title, content: JSON.parse(sent) });
    if (sent === JSON.stringify(editor.getJSON())) { setStatus('Saved'); setDirty(false); }
    onSaved();
  });
  const tool = (label, name, command, attrs) => (
    <button aria-pressed={editor.isActive(name, attrs)} onClick={() => editor.chain().focus()[command](attrs).run()}>{label}</button>);
  return (
    <main onKeyDown={e => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save(); } }}>
      <div className="bar">
        <input aria-label="Title" value={title} maxLength={200} onChange={e => { setTitle(e.target.value); changed(); }} />
        <span>{status}</span><button onClick={save}>Save</button>
        {doc.owner === user ? (
          <select value="" aria-label="Share with" onChange={e => { const who = e.target.value; run(async () => {
            await api(user, `/docs/${doc.id}/share`, 'POST', { username: who }); alert(`Shared with ${who}.`); }); }}>
            <option value="" disabled>Share with…</option>
            {['asha', 'ben', 'chitra'].filter(u => u !== user).map(u => <option key={u}>{u}</option>)}
          </select>) : <span>Shared by {doc.owner}</span>}
      </div>
      <div className="bar">
        {tool('Bold', 'bold', 'toggleBold')}{tool('Italic', 'italic', 'toggleItalic')}{tool('Underline', 'underline', 'toggleUnderline')}
        {tool('Heading 1', 'heading', 'toggleHeading', { level: 1 })}{tool('Heading 2', 'heading', 'toggleHeading', { level: 2 })}
        {tool('Bullets', 'bulletList', 'toggleBulletList')}{tool('Numbers', 'orderedList', 'toggleOrderedList')}
      </div>
      <EditorContent editor={editor} className="page" />
    </main>);
}

function App() {
  const [user, setUser] = useState('asha');
  const [docs, setDocs] = useState([]);
  const [doc, setDoc] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const run = async fn => { try { setError(''); await fn(); } catch (e) { setError(e.message); } };
  const load = () => run(async () => setDocs(await api(user, '/docs')));
  useEffect(() => { load(); }, [user]);
  useEffect(() => { window.onbeforeunload = dirty ? () => true : null; }, [dirty]);
  const leave = () => !dirty || confirm('Discard unsaved changes?');
  const show = get => { if (leave()) run(async () => { const d = await get(); setDirty(false); setDoc(d); load(); }); };
  const upload = e => { const file = e.target.files[0]; e.target.value = '';
    if (file) show(async () => api(user, '/import', 'POST', { filename: file.name, text: await file.text() })); };
  const list = (heading, items) => (<section><h2>{heading}</h2>{items.length ? items.map(d =>
    <button key={d.id} aria-current={doc?.id === d.id} onClick={() => show(() => api(user, `/docs/${d.id}`))}>{d.title}</button>) : <p>None yet.</p>}</section>);
  return (<>
    <nav>
      <label>Signed in as (demo) <select value={user} onChange={e => { if (leave()) { setDirty(false); setDoc(null); setDocs([]); setUser(e.target.value); } }}>
        <option>asha</option><option>ben</option><option>chitra</option></select></label>
      <button onClick={() => show(() => api(user, '/docs', 'POST'))}>New document</button>
      <label>Import .txt or .md <input type="file" accept=".txt,.md" onChange={upload} /></label>
      {list('My documents', docs.filter(d => d.owner === user))}
      {list('Shared with me', docs.filter(d => d.owner !== user))}
    </nav>
    <div>
      {error && <p role="alert">{error}</p>}
      {doc ? <Editor key={doc.id} {...{ user, doc, setDirty, run }} onSaved={load} /> : <main><p>Create, import or open a document.</p></main>}
    </div>
  </>);
}
createRoot(document.getElementById('root')).render(<App />);
