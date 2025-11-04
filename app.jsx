const { useState, useEffect, useMemo } = React;
const { createRoot } = ReactDOM;
const { ThemeProvider, createTheme, CssBaseline, AppBar, Toolbar, Typography, Container, Button, IconButton, Box, Dialog, DialogTitle, DialogContent, DialogActions, TextField, Chip, MenuItem } = MaterialUI;

const STORAGE_KEY = 'task_app_v1';
const COLUMNS = ['Todo','In Progress','Done'];

function uid(){ return Math.random().toString(36).slice(2,10); }
function now(){ return new Date().toISOString(); }

function readLocal(){ try{ return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; } catch{ return []; } }
function writeLocal(tasks){ localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks)); }

function useStore(){
  const db = window.getFirestoreIfEnabled?.();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(()=>{
    if(!db){ setTasks(readLocal()); setLoading(false); return; }
    const col = db.collection(window.TASK_APP_FIREBASE.COLLECTION);
    const unsub = col.orderBy('createdAt','asc').onSnapshot(snap=>{
      const rows = snap.docs.map(d=> ({ id: d.id, ...d.data() }));
      setTasks(rows);
      setLoading(false);
    });
    return unsub;
  },[]);

  function saveAll(next){
    if(!db){ writeLocal(next); setTasks(next); return Promise.resolve(); }
    const col = db.collection(window.TASK_APP_FIREBASE.COLLECTION);
    // naive sync: clear + add
    return col.get().then(s=> Promise.all(s.docs.map(d=> d.ref.delete()))).then(()=>{
      return Promise.all(next.map(t=> col.doc(t.id).set(t)));
    });
  }

  function createTask(input){
    const task = { id: uid(), title: input.title, description: input.description || '', status: input.status || 'Todo', tag: input.tag || 'General', createdAt: now(), updatedAt: now() };
    const next = [...tasks, task];
    return saveAll(next);
  }
  function updateTask(id, patch){
    const next = tasks.map(t=> t.id===id? { ...t, ...patch, updatedAt: now() }: t);
    return saveAll(next);
  }
  function removeTask(id){
    const next = tasks.filter(t=> t.id!==id);
    return saveAll(next);
  }

  return { tasks, loading, createTask, updateTask, removeTask, setTasks, saveAll };
}

function Column({ name, items, onDrop }){
  const listId = `list-${name.replace(/\s/g,'').toLowerCase()}`;
  useEffect(()=>{
    const el = document.getElementById(listId);
    if(!el) return;
    const sortable = Sortable.create(el, {
      group: 'tasks',
      animation: 150,
      ghostClass: 'drag-ghost',
      onAdd: (evt)=>{
        const id = evt.item.dataset.id;
        onDrop(id, name, evt.newIndex);
      }
    });
    return ()=> sortable?.destroy();
  },[listId, name, onDrop]);

  return (
    <div className="column">
      <div className="col-header">
        <Typography variant="subtitle1" fontWeight={600}>{name}</Typography>
        <Chip size="small" label={items.length} />
      </div>
      <div id={listId} className="tasks">
        {items.map(t => (
          <div key={t.id} data-id={t.id} className="task">
            <Typography variant="subtitle1" fontWeight={600}>{t.title}</Typography>
            {t.description && <Typography className="muted" variant="body2" sx={{mt: .5}}>{t.description}</Typography>}
            <Box sx={{display:'flex',justifyContent:'space-between',alignItems:'center',mt:1}}>
              <Chip size="small" label={t.tag || 'General'} />
              <Box className="toolbar">
                <IconButton size="small" title="Edit" onClick={()=> document.dispatchEvent(new CustomEvent('edit-task',{detail:t}))}>
                  <span className="material-icons" style={{fontSize:18}}>edit</span>
                </IconButton>
                <IconButton size="small" title="Delete" onClick={()=> document.dispatchEvent(new CustomEvent('delete-task',{detail:t}))}>
                  <span className="material-icons" style={{fontSize:18}}>delete</span>
                </IconButton>
              </Box>
            </Box>
          </div>
        ))}
      </div>
    </div>
  );
}

function TaskDialog({ open, onClose, initial, onSave }){
  const [title, setTitle] = useState(initial?.title || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [status, setStatus] = useState(initial?.status || 'Todo');
  const [tag, setTag] = useState(initial?.tag || 'General');
  useEffect(()=>{ if(open){ setTitle(initial?.title||''); setDescription(initial?.description||''); setStatus(initial?.status||'Todo'); setTag(initial?.tag||'General'); } },[open, initial]);
  return (
    <Dialog open={open} onClose={onClose} fullWidth>
      <DialogTitle>{initial? 'Edit task':'New task'}</DialogTitle>
      <DialogContent sx={{pt:1}}>
        <TextField autoFocus margin="dense" label="Title" fullWidth value={title} onChange={e=> setTitle(e.target.value)} />
        <TextField margin="dense" label="Description" fullWidth multiline minRows={3} value={description} onChange={e=> setDescription(e.target.value)} />
        <TextField select margin="dense" label="Status" fullWidth value={status} onChange={e=> setStatus(e.target.value)}>
          {COLUMNS.map(c=> <MenuItem key={c} value={c}>{c}</MenuItem>)}
        </TextField>
        <TextField margin="dense" label="Tag" fullWidth value={tag} onChange={e=> setTag(e.target.value)} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={()=> onSave({ title, description, status, tag })} disabled={!title.trim()}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}

function App(){
  const theme = useMemo(()=> createTheme({ palette: { mode: 'light', primary: { main: '#1a73e8' } } }), []);
  const store = useStore();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  useEffect(()=>{
    const onEdit = (e)=>{ setEditing(e.detail); setDialogOpen(true); };
    const onDelete = (e)=>{
      const t = e.detail; if(confirm(`Delete "${t.title}"?`)){ store.removeTask(t.id); }
    };
    document.addEventListener('edit-task', onEdit);
    document.addEventListener('delete-task', onDelete);
    return ()=>{ document.removeEventListener('edit-task', onEdit); document.removeEventListener('delete-task', onDelete); };
  },[]);

  const byColumn = useMemo(()=>{
    return COLUMNS.reduce((acc, c)=> ({ ...acc, [c]: store.tasks.filter(t=> t.status===c) }), {});
  }, [store.tasks]);

  function handleDrop(id, newStatus, newIndex){
    const moved = store.tasks.find(t=> t.id===id);
    if(!moved) return;
    const others = store.tasks.filter(t=> t.id!==id);
    const target = others.filter(t=> t.status===newStatus);
    target.splice(newIndex, 0, { ...moved, status: newStatus });
    const reordered = [
      ...others.filter(t=> t.status!==newStatus),
      ...target
    ];
    store.saveAll(reordered);
  }

  function saveTask(input){
    if(editing){ store.updateTask(editing.id, input).then(()=> setDialogOpen(false)); }
    else { store.createTask(input).then(()=> setDialogOpen(false)); }
  }

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AppBar position="sticky" color="default" elevation={1}>
        <Toolbar>
          <Typography variant="h6" sx={{flex:1}}>Task Management App</Typography>
          <Button variant="contained" onClick={()=> { setEditing(null); setDialogOpen(true); }}>New Task</Button>
        </Toolbar>
      </AppBar>
      <Container sx={{py:3}}>
        <Box sx={{display:'flex',justifyContent:'space-between',alignItems:'center',mb:2}}>
          <Typography className="muted">{store.loading? 'Loading…': `${store.tasks.length} task(s)`}{window.getFirestoreIfEnabled?.()? ' • Synced to Firestore':' • Local only'}</Typography>
        </Box>
        <div className="board">
          {COLUMNS.map(col => (
            <Column key={col} name={col} items={byColumn[col] || []} onDrop={handleDrop} />
          ))}
        </div>
      </Container>
      <TaskDialog open={dialogOpen} onClose={()=> setDialogOpen(false)} initial={editing} onSave={saveTask} />
    </ThemeProvider>
  );
}

createRoot(document.getElementById('root')).render(<App />);






