import { useRef, useState } from 'react';
import { Send, Sparkles, X } from 'lucide-react';
import { day } from '../services/taskService';
import * as authService from '../services/authService';

function assistantReply(prompt, tasks) {
  const text = prompt.toLowerCase();
  const mentionedTask = tasks.find((task) => text.includes(task.title.toLowerCase()));
  if (mentionedTask && /\b(work|working|start|starting|doing|currently)\b/.test(text)) {
    return { text: `I'll tell your manager you're working on "${mentionedTask.title}".`, task: mentionedTask };
  }
  if (/\b(completed|complete|done|finished)\b/.test(text)) {
    return {
      text: 'These tasks are marked completed:',
      tasks: tasks.filter((task) => task.status === 'Done'),
    };
  }
  if (/\b(pending|not completed|unfinished|open tasks)\b/.test(text)) {
    return {
      text: 'These tasks are still pending:',
      tasks: tasks.filter((task) => task.status !== 'Done'),
    };
  }
  if (/\b(upcoming|next|future)\b/.test(text)) {
    return {
      text: 'These open tasks have future due dates:',
      tasks: tasks.filter((task) => task.status !== 'Done' && task.dueDate?.slice(0, 10) > day())
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    };
  }
  if (/\btoday\b/.test(text)) {
    return {
      text: 'These open tasks are due today:',
      tasks: tasks.filter((task) => task.status !== 'Done' && task.dueDate?.slice(0, 10) === day()),
    };
  }
  if (/\b(assigned|assignments|my tasks|all tasks)\b/.test(text)) {
    return { text: 'Here are the tasks assigned to you:', tasks };
  }
  if (/\b(working|work|currently|progress|doing)\b/.test(text)) {
    const active = tasks.filter((task) => task.status === 'In Progress');
    return active.length
      ? { text: 'You marked these tasks as In Progress:', tasks: active }
      : {
        text: 'Nothing is marked In Progress yet. Choose a task below to tell your manager you are starting it.',
        tasks: tasks.filter((task) => task.status !== 'Done'),
      };
  }
  return {
    text: 'I can show tasks assigned to you, pending tasks, completed tasks, or upcoming work. Ask “What tasks are assigned to me?”',
  };
}

export default function Chatbot({ tasks, onWorkReported }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [notified, setNotified] = useState(() => new Set());
  const [messages, setMessages] = useState([{
    id: 1,
    sender: 'assistant',
    text: 'Hi! Ask me for your assigned, pending, completed, or upcoming tasks. I can also tell your manager when you start working on a task.',
  }]);
  const nextId = useRef(2);

  function append(message) {
    setMessages((current) => [...current, { ...message, id: nextId.current++ }]);
  }

  async function sendPrompt(prompt) {
    const text = prompt.trim();
    if (!text || sending) return;
    setDraft('');
    append({ sender: 'user', text });
    setSending(true);
    try {
      const reply = assistantReply(text, tasks);
      if (reply.task) {
        const result = await authService.reportWorking(reply.task.id);
        onWorkReported(result.task);
        setNotified((current) => new Set(current).add(reply.task.id));
        append({ sender: 'assistant', text: result.update.message });
      } else {
        append({ ...reply, sender: 'assistant' });
      }
    } catch (requestError) {
      append({
        sender: 'assistant',
        text: requestError.response?.data?.error || requestError.message || 'I could not send that update. Please try again.',
      });
    } finally {
      setSending(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    sendPrompt(draft);
  }

  return (
    <div className="chatbot">
      {open ? (
        <section className="chat-panel" aria-label="Task assistant">
          <header className="chat-header">
            <div><Sparkles size={18} /><strong>Task assistant</strong></div>
            <button type="button" className="chat-close" aria-label="Close assistant" onClick={() => setOpen(false)}><X size={20} /></button>
          </header>
          <div className="chat-messages" role="log" aria-live="polite">
            {messages.map((message) => (
              <div key={message.id} className={`chat-message ${message.sender}`}>
                <p>{message.text}</p>
                {message.tasks && (message.tasks.length
                  ? <ul className="chat-task-list">{message.tasks.map((task) => (
                    <li key={task.id}>
                      <div><strong>{task.title}</strong><small>{task.status}{task.dueDate ? ` · Due ${task.dueDate.slice(0, 10)}` : ''}</small></div>
                      {task.status !== 'Done' && (
                        <button
                          type="button"
                          disabled={sending || notified.has(task.id)}
                          onClick={() => sendPrompt(`I'm working on ${task.title}`)}
                        >
                          {notified.has(task.id) ? 'Manager notified' : 'Tell manager'}
                        </button>
                      )}
                    </li>
                  ))}</ul>
                  : <small>No matching tasks.</small>)}
              </div>
            ))}
            {sending && <p className="chat-typing" role="status">Checking your tasks…</p>}
          </div>
          <div className="chat-prompts" aria-label="Suggested questions">
            <button type="button" disabled={sending} onClick={() => sendPrompt('Show my assigned tasks')}>Assigned</button>
            <button type="button" disabled={sending} onClick={() => sendPrompt('Show my pending tasks')}>Pending</button>
            <button type="button" disabled={sending} onClick={() => sendPrompt('What tasks are completed?')}>Completed</button>
            <button type="button" disabled={sending} onClick={() => sendPrompt('What are my tasks today?')}>Today</button>
            <button type="button" disabled={sending} onClick={() => sendPrompt('What tasks are upcoming?')}>Upcoming</button>
            <button type="button" disabled={sending} onClick={() => sendPrompt('What am I working on?')}>Current work</button>
          </div>
          <form className="chat-input" onSubmit={submit}>
            <input aria-label="Ask about your tasks" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Ask about your tasks…" />
            <button type="submit" className="primary" aria-label="Send message" disabled={sending || !draft.trim()}><Send size={17} /></button>
          </form>
        </section>
      ) : (
        <button type="button" className="chat-launch" aria-label="Open task assistant" onClick={() => setOpen(true)}>
          <img src="/task-assistant-logo.jpeg" alt="" />
        </button>
      )}
    </div>
  );
}
