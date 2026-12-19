import { useCallback, useEffect, useState } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import {
  CalendarDays,
  CheckCircle2,
  ContactRound,
  FileText,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Plus,
  Search,
  UserRound,
} from 'lucide-react';
import Chatbot from './components/Chatbot';
import Dashboard from './pages/Dashboard';
import Employees from './pages/Employees';
import Login from './pages/Login';
import Profile from './pages/Profile';
import Reports from './pages/Reports';
import Tasks from './pages/Tasks';
import TaskForm from './components/TaskForm';
import * as authService from './services/authService';
import * as taskService from './services/taskService';

const blankTask = { title: '', description: '', status: 'Todo', priority: 'Medium', dueDate: '', project: '', labels: [] };
const taskPages = new Set(['/', '/tasks', '/upcoming', '/completed']);

function Workspace({ user, onUserUpdated, onLogout }) {
  const [tasks, setTasks] = useState([]);
  const [activeTask, setActiveTask] = useState(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const location = useLocation();

  const refreshTasks = useCallback(async () => {
    setLoading(true);
    try {
      setTasks(await taskService.list());
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message || 'Could not load tasks.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    taskService.list().then((loadedTasks) => {
      if (active) {
        setTasks(loadedTasks);
        setError('');
      }
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.error || requestError.message || 'Could not load tasks.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  async function saveTask(task) {
    try {
      const saved = await taskService.save(task);
      setTasks((current) => task.id
        ? current.map((item) => item.id === saved.id ? saved : item)
        : [saved, ...current]);
      setError('');
      return true;
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message || 'Could not save the task.');
      return false;
    }
  }

  async function removeTask(id) {
    try {
      await taskService.remove(id);
      setTasks((current) => current.filter((task) => task.id !== id));
      setError('');
      return true;
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message || 'Could not delete the task.');
      return false;
    }
  }

  async function addTaskComment(id, comment) {
    try {
      const updatedTask = await taskService.addComment(id, comment);
      setTasks((current) => current.map((task) => task.id === updatedTask.id ? updatedTask : task));
      setActiveTask((current) => current?.id === updatedTask.id ? updatedTask : current);
      setError('');
      return updatedTask;
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message || 'Could not add the comment.');
      return null;
    }
  }

  function updateTask(updatedTask) {
    setTasks((current) => current.map((task) => task.id === updatedTask.id ? updatedTask : task));
    setActiveTask((current) => current?.id === updatedTask.id ? updatedTask : current);
  }

  const actions = { save: saveTask, remove: removeTask, comment: addTaskComment, open: setActiveTask };
  const pageTitle = {
    '/': 'Dashboard',
    '/tasks': 'All tasks',
    '/upcoming': 'Upcoming tasks',
    '/completed': 'Completed tasks',
    '/reports': user.role === 'manager' ? 'Manager reports' : 'My reports',
    '/employees': 'Employees',
    '/profile': 'My profile',
  }[location.pathname] || 'Task Flow';
  const showTaskControls = taskPages.has(location.pathname);

  return (
    <div className="app">
      <aside>
        <strong className="brand">Task Flow</strong>
        <nav aria-label="Main navigation">
          <NavLink to="/"><LayoutDashboard size={18} />Dashboard</NavLink>
          <NavLink to="/tasks"><ListTodo size={18} />All tasks</NavLink>
          <NavLink to="/upcoming"><CalendarDays size={18} />Upcoming</NavLink>
          <NavLink to="/completed"><CheckCircle2 size={18} />Completed</NavLink>
          <NavLink to="/reports"><FileText size={18} />{user.role === 'manager' ? 'Manager reports' : 'My reports'}</NavLink>
          {user.role === 'manager' && <NavLink to="/employees"><ContactRound size={18} />Employees</NavLink>}
          <NavLink to="/profile"><UserRound size={18} />Profile</NavLink>
        </nav>
        <div className="account-summary">
          <span>{user.name}</span>
          <small>{user.role}</small>
          <button type="button" className="logout-button" onClick={onLogout}><LogOut size={17} />Sign out</button>
        </div>
      </aside>

      <main>
        <header>
          <h1>{pageTitle}</h1>
          {showTaskControls && (
            <>
              <label className="search">
                <Search size={18} aria-hidden="true" />
                <input aria-label="Search tasks" placeholder="Search tasks" value={query} onChange={(event) => setQuery(event.target.value)} />
              </label>
              {user.role === 'manager' && (
                <button className="primary" onClick={() => setActiveTask(blankTask)}><Plus size={18} />New task</button>
              )}
            </>
          )}
        </header>

        {error && <p className="status error" role="alert">{error}</p>}
        {taskPages.has(location.pathname) && (loading
          ? <p className="empty" role="status">Loading tasks…</p>
          : <Routes>
            <Route path="/" element={<Dashboard tasks={tasks} actions={actions} />} />
            <Route path="/tasks" element={<Tasks tasks={tasks} actions={actions} query={query} view="all" user={user} />} />
            <Route path="/upcoming" element={<Tasks tasks={tasks} actions={actions} query={query} view="upcoming" user={user} />} />
            <Route path="/completed" element={<Tasks tasks={tasks} actions={actions} query={query} view="completed" user={user} />} />
          </Routes>)}
        {location.pathname === '/reports' && <Reports user={user} />}
        {location.pathname === '/employees' && (user.role === 'manager' ? <Employees /> : <Navigate to="/reports" replace />)}
        {location.pathname === '/profile' && <Profile user={user} onUserUpdated={onUserUpdated} />}
        {error && !loading && taskPages.has(location.pathname) && (
          <button type="button" onClick={() => { setLoading(true); refreshTasks(); }}>Retry loading</button>
        )}
        {activeTask && <TaskForm task={activeTask} actions={actions} onClose={() => setActiveTask(null)} user={user} />}
      </main>
      {user.role === 'employee' && location.pathname === '/' && (
        <Chatbot
          tasks={tasks}
          taskLoading={loading}
          taskError={error}
          onRetry={refreshTasks}
          onTaskUpdated={updateTask}
        />
      )}
    </div>
  );
}

export default function App() {
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState('');

  useEffect(() => {
    let active = true;
    authService.currentUser().then((currentUser) => {
      if (active) setUser(currentUser);
    }).catch((requestError) => {
      if (active && requestError.response?.status !== 401) {
        setSessionError(requestError.response?.data?.error || 'Could not connect to the account service.');
      }
    }).finally(() => {
      if (active) setCheckingSession(false);
    });
    return () => { active = false; };
  }, []);

  async function logout() {
    try {
      await authService.logout();
      setUser(null);
      setSessionError('');
    } catch (requestError) {
      setSessionError(requestError.response?.data?.error || requestError.message || 'Could not sign out.');
    }
  }

  if (checkingSession && location.pathname !== '/login') {
    return <main className="auth-shell"><p role="status">Checking your session…</p></main>;
  }

  return (
    <Routes>
      <Route path="/login" element={user
        ? <Navigate to="/" replace />
        : <Login initialError={sessionError} onLogin={(signedInUser) => { setSessionError(''); setUser(signedInUser); }} />} />
      <Route path="*" element={user
        ? <Workspace user={user} onUserUpdated={setUser} onLogout={logout} />
        : <Navigate to="/login" replace />} />
    </Routes>
  );
}
