import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock3,
  ListTodo,
  LoaderCircle,
  RefreshCw,
  Send,
  TrendingUp,
  Trash2,
  X,
} from 'lucide-react';
import { day } from '../services/taskService';
import * as authService from '../services/authService';
import * as taskService from '../services/taskService';

const assistantImage = '/task-assistant-bot.png';
const pendingStatuses = new Set(['Todo', 'Review']);

const quickActions = [
  { title: 'Assigned Tasks', detail: 'Everything on your list', icon: ListTodo, prompt: 'Show my assigned tasks' },
  { title: 'Pending Tasks', detail: 'See what still needs work', icon: Clock3, prompt: 'Show my pending tasks' },
  { title: 'Completed Tasks', detail: 'Review finished work', icon: CheckCircle2, prompt: 'Show my completed tasks' },
  { title: 'Upcoming Deadlines', detail: 'Plan what is coming up', icon: CalendarDays, prompt: 'Show my upcoming deadlines' },
  { title: 'Current Work', detail: 'See what is in progress', icon: Activity, prompt: 'What am I working on?' },
  { title: 'My Progress', detail: 'Check your completion rate', icon: TrendingUp, prompt: 'Show my progress' },
];

function makeMessage(sender, text, details = {}) {
  return {
    sender,
    text,
    createdAt: new Date().toISOString(),
    ...details,
  };
}

function formatTime(value) {
  return new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function formatDeadline(value) {
  if (!value) return 'No deadline';
  return new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function assistantReply(prompt, tasks) {
  const text = prompt.toLowerCase();
  const mentionedTask = tasks.find((task) => text.includes(task.title.toLowerCase()));
  const completeIntent = /\b(mark|set|change|update|make)\b.*\b(done|complete(?:d)?|finished)\b|\b(complete|finish)\s+(?:the\s+)?(?:task|it)\b|\b(i completed|i've completed|i have completed|i finished|i've finished|i have finished|i'm done with|i am done with|done with)\b/.test(text);
  const startIntent = /\b(start|begin|work on|working on|pick up)\b/.test(text);

  if (mentionedTask && completeIntent) {
    if (mentionedTask.status === 'Done') {
      return { text: `"${mentionedTask.title}" is already marked complete.`, tasks: [mentionedTask] };
    }
    return {
      text: `Would you like to mark "${mentionedTask.title}" as complete? Your manager will be notified.`,
      pendingAction: { type: 'complete', task: mentionedTask },
    };
  }
  if (mentionedTask && startIntent) {
    if (mentionedTask.status === 'Done') {
      return { text: `"${mentionedTask.title}" is already complete.`, tasks: [mentionedTask] };
    }
    if (mentionedTask.status === 'In Progress') {
      return { text: `"${mentionedTask.title}" is already in progress. Your manager has been notified.`, tasks: [mentionedTask] };
    }
    return {
      text: `Would you like to mark "${mentionedTask.title}" as In Progress and notify your manager?`,
      pendingAction: { type: 'start', task: mentionedTask },
    };
  }
  if (mentionedTask && /\b(status|progress|details?)\b/.test(text)) {
    return { text: `"${mentionedTask.title}" is currently ${mentionedTask.status}.`, tasks: [mentionedTask] };
  }
  if (/\b(my progress|progress|completion rate|how am i doing|summary)\b/.test(text)) {
    const completed = tasks.filter((task) => task.status === 'Done').length;
    const pending = tasks.filter((task) => pendingStatuses.has(task.status)).length;
    const inProgress = tasks.filter((task) => task.status === 'In Progress').length;
    return {
      text: 'Here is your current task progress.',
      progress: {
        total: tasks.length,
        completed,
        pending,
        inProgress,
        percentage: tasks.length ? Math.round((completed / tasks.length) * 100) : 0,
      },
    };
  }
  if (/\b(completed|complete|done|finished)\b/.test(text)) {
    return { text: 'Here are your completed tasks:', tasks: tasks.filter((task) => task.status === 'Done') };
  }
  if (/\b(pending|not completed|unfinished|open tasks|remaining)\b/.test(text)) {
    return {
      text: 'These tasks are waiting to be started or reviewed:',
      tasks: tasks.filter((task) => pendingStatuses.has(task.status)),
    };
  }
  if (/\b(overdue|late|past due)\b/.test(text)) {
    return {
      text: 'These open tasks are past their deadlines:',
      tasks: tasks.filter((task) => task.status !== 'Done' && task.dueDate?.slice(0, 10) < day())
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    };
  }
  if (/\b(upcoming|next|future|deadline|due date)\b/.test(text)) {
    return {
      text: 'Here are your upcoming deadlines:',
      tasks: tasks.filter((task) => task.status !== 'Done' && task.dueDate?.slice(0, 10) >= day())
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    };
  }
  if (/\btoday\b/.test(text)) {
    return {
      text: 'These open tasks are due today:',
      tasks: tasks.filter((task) => task.status !== 'Done' && task.dueDate?.slice(0, 10) === day()),
    };
  }
  if (/\b(current work|currently working|working on|in progress|what am i doing)\b/.test(text)) {
    return {
      text: 'Here is what you currently have in progress:',
      tasks: tasks.filter((task) => task.status === 'In Progress'),
    };
  }
  if (/\b(assigned|assignments|my tasks|all tasks|task list)\b/.test(text)) {
    return { text: 'Here are the tasks assigned to you:', tasks };
  }
  return {
    text: 'I can show your assigned, pending, completed, upcoming, or in-progress tasks. You can also ask for your progress or ask me to start or complete a specific task.',
  };
}

function TaskCard({ task, disabled, onRequestAction }) {
  return (
    <article className="chat-task-card">
      <div className="chat-task-title">
        <strong>{task.title}</strong>
        <span className={`chat-task-status ${task.status.toLowerCase().replace(/\s+/g, '-')}`}>{task.status}</span>
      </div>
      <div className="chat-task-meta">
        <span className={`chat-priority ${task.priority.toLowerCase()}`}>Priority · {task.priority}</span>
        <span><CalendarDays size={13} aria-hidden="true" />Due · {formatDeadline(task.dueDate)}</span>
      </div>
      {task.status !== 'Done' && (
        <div className="chat-task-actions">
          {task.status !== 'In Progress' && (
            <button type="button" disabled={disabled} onClick={() => onRequestAction('start', task)}>
              Start task
            </button>
          )}
          <button type="button" className="chat-complete-button" disabled={disabled} onClick={() => onRequestAction('complete', task)}>
            Mark complete
          </button>
        </div>
      )}
    </article>
  );
}

function ProgressCard({ progress }) {
  return (
    <div className="chat-progress-card">
      <div className="chat-progress-heading">
        <span>Completion</span>
        <strong>{progress.percentage}%</strong>
      </div>
      <progress max="100" value={progress.percentage} aria-label={`Task completion ${progress.percentage}%`} />
      <div className="chat-progress-stats">
        <span><strong>{progress.completed}</strong> completed</span>
        <span><strong>{progress.pending}</strong> pending</span>
        <span><strong>{progress.inProgress}</strong> in progress</span>
      </div>
      {!progress.total && <small>No tasks have been assigned yet.</small>}
    </div>
  );
}

export default function Chatbot({
  tasks = [],
  taskLoading = false,
  taskError = '',
  onRetry,
  onTaskUpdated,
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState(() => [
    makeMessage('assistant', 'Hi! I’m your TaskFlow assistant. Ask about your work, or use a quick action below to get started.', { id: 1 }),
  ]);
  const nextId = useRef(2);
  const endOfMessages = useRef(null);

  useEffect(() => {
    if (open) endOfMessages.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending, open, taskLoading, taskError]);

  function append(message) {
    const id = nextId.current;
    nextId.current += 1;
    setMessages((current) => [...current, makeMessage(message.sender, message.text, { ...message, id })]);
    return id;
  }

  async function sendPrompt(prompt) {
    const text = prompt.trim();
    if (!text || sending || taskLoading || taskError) return;
    setDraft('');
    append({ sender: 'user', text });
    setSending(true);
    await new Promise((resolve) => window.setTimeout(resolve, 220));
    append({ ...assistantReply(text, tasks), sender: 'assistant' });
    setSending(false);
  }

  function requestAction(type, task) {
    const description = type === 'start'
      ? `Would you like to start "${task.title}"? It will be marked In Progress and your manager will be notified.`
      : `Would you like to mark "${task.title}" as complete? Your manager will be notified.`;
    append({
      sender: 'assistant',
      text: description,
      pendingAction: { type, task },
    });
  }

  async function confirmAction(message) {
    if (!message.pendingAction || sending) return;
    setSending(true);
    try {
      const { type, task } = message.pendingAction;
      const result = type === 'start'
        ? await authService.reportWorking(task.id)
        : { task: await taskService.save({ id: task.id, status: 'Done', progress: 100 }) };
      onTaskUpdated(result.task);
      setMessages((current) => current.map((item) => {
        const updated = { ...item };
        if (item.tasks) {
          updated.tasks = item.tasks.map((itemTask) => itemTask.id === result.task.id ? result.task : itemTask);
        }
        if (item.pendingAction?.task.id === result.task.id) {
          updated.pendingAction = { ...item.pendingAction, task: result.task };
        }
        if (item.id === message.id) {
          updated.text = result.update?.message || `You completed "${result.task.title}". Your manager was notified.`;
          updated.pendingAction = null;
          updated.actionError = '';
        }
        return updated;
      }));
    } catch (requestError) {
      setMessages((current) => current.map((item) => item.id === message.id
        ? {
          ...item,
          actionError: requestError.response?.data?.error || requestError.message || 'Could not update this task. Please retry.',
        }
        : item));
    } finally {
      setSending(false);
    }
  }

  function cancelAction(messageId) {
    setMessages((current) => current.map((item) => item.id === messageId
      ? { ...item, pendingAction: null, text: 'No task changes were made.' }
      : item));
  }

  function clearChat() {
    setMessages([makeMessage('assistant', 'Chat cleared. Ask me about your assigned tasks, deadlines, or progress.', { id: 1 })]);
    nextId.current = 2;
    setDraft('');
  }

  function submit(event) {
    event.preventDefault();
    sendPrompt(draft);
  }

  return (
    <div className="chatbot">
      {open ? (
        <section className="chat-panel" role="dialog" aria-label="TaskFlow AI assistant">
          <header className="chat-header">
            <div className="chat-header-brand">
              <span className="chat-header-avatar"><img src={assistantImage} alt="" /></span>
              <div>
                <strong>TaskFlow AI Assistant</strong>
                <small className={taskError ? 'offline' : taskLoading ? 'connecting' : 'online'}>
                  <i />{taskError ? 'Offline' : taskLoading ? 'Connecting' : 'Online'} · your task data
                </small>
              </div>
            </div>
            <div className="chat-header-actions">
              <button type="button" aria-label="Clear chat" title="Clear chat" disabled={sending} onClick={clearChat}>
                <Trash2 size={17} />
              </button>
              <button type="button" aria-label="Close assistant" title="Close assistant" onClick={() => setOpen(false)}>
                <X size={20} />
              </button>
            </div>
          </header>

          <section className="chat-quick-section" aria-label="Quick actions">
            <div className="chat-quick-heading">
              <span>What can I help with?</span>
              <small>Quick actions</small>
            </div>
            <div className="chat-quick-actions">
              {quickActions.map(({ title, detail, icon: Icon, prompt }) => (
                <button key={title} type="button" disabled={taskLoading || Boolean(taskError) || sending} onClick={() => sendPrompt(prompt)}>
                  <Icon size={16} aria-hidden="true" />
                  <span><strong>{title}</strong><small>{detail}</small></span>
                </button>
              ))}
            </div>
          </section>

          <div className="chat-messages" role="log" aria-live="polite" aria-relevant="additions text">
            {taskLoading && (
              <div className="chat-load-state" role="status"><LoaderCircle size={17} className="chat-spinner" />Loading your assigned tasks…</div>
            )}
            {!taskLoading && taskError && (
              <div className="chat-load-error" role="alert">
                <AlertCircle size={17} />
                <span>Couldn’t load your tasks. Check your connection and try again.</span>
                <button type="button" onClick={onRetry}><RefreshCw size={14} />Retry</button>
              </div>
            )}
            {!taskLoading && !taskError && !tasks.length && messages.length === 1 && (
              <div className="chat-load-state">No tasks assigned yet. Your manager can add tasks to your list.</div>
            )}
            {messages.map((message) => (
              <article key={message.id} className={`chat-message ${message.sender}`}>
                {message.sender === 'assistant'
                  ? <img className="chat-message-avatar" src={assistantImage} alt="" />
                  : <span className="chat-message-avatar user-avatar" aria-hidden="true">You</span>}
                <div className="chat-message-content">
                  <div className="chat-message-bubble">
                    <p>{message.text}</p>
                    {message.tasks && (message.tasks.length
                      ? <div className="chat-task-list">{message.tasks.map((task) => (
                        <TaskCard key={task.id} task={task} disabled={sending} onRequestAction={requestAction} />
                      ))}</div>
                      : <p className="chat-empty-result">No tasks match that request.</p>)}
                    {message.progress && <ProgressCard progress={message.progress} />}
                    {message.pendingAction && (
                      <div className="chat-confirmation">
                        <button type="button" className="chat-confirm-button" disabled={sending} onClick={() => confirmAction(message)}>
                          <CheckCircle2 size={15} />{sending ? 'Updating…' : 'Confirm update'}
                        </button>
                        <button type="button" disabled={sending} onClick={() => cancelAction(message.id)}>Cancel</button>
                      </div>
                    )}
                    {message.actionError && <p className="chat-action-error" role="alert">{message.actionError}</p>}
                  </div>
                  <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
                </div>
              </article>
            ))}
            {sending && <div className="chat-typing" role="status"><span /><span /><span />TaskFlow is thinking…</div>}
            <div ref={endOfMessages} />
          </div>

          <div className="chat-suggestions" aria-label="Suggested questions">
            <button type="button" disabled={taskLoading || Boolean(taskError) || sending} onClick={() => sendPrompt('What should I focus on today?')}>What needs attention?</button>
            <button type="button" disabled={taskLoading || Boolean(taskError) || sending} onClick={() => sendPrompt('Do I have any overdue tasks?')}>Any overdue tasks?</button>
            <button type="button" disabled={taskLoading || Boolean(taskError) || sending} onClick={() => sendPrompt('Show my progress')}>My progress</button>
          </div>
          <form className="chat-input" onSubmit={submit}>
            <input
              aria-label="Ask about your tasks"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask about your tasks…"
              disabled={taskLoading || Boolean(taskError) || sending}
            />
            <button type="submit" className="primary" aria-label="Send message" disabled={taskLoading || Boolean(taskError) || sending || !draft.trim()}>
              <Send size={17} />
            </button>
          </form>
        </section>
      ) : (
        <button type="button" className="chat-launch" aria-label="Open task assistant" onClick={() => setOpen(true)}>
          <img src={assistantImage} alt="" />
          <span className="chat-launch-indicator" />
        </button>
      )}
    </div>
  );
}
