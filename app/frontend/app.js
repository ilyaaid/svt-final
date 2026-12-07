const authForm = document.querySelector('#auth-form');
const workspace = document.querySelector('#workspace');
const tokenInput = document.querySelector('#token');
const author = document.querySelector('#author');
const runIdInput = document.querySelector('#run-id');
const titleInput = document.querySelector('#title');
const tasksList = document.querySelector('#tasks');
const empty = document.querySelector('#empty');
const message = document.querySelector('#message');
let token = '';
let shownRunId = null;

function showMessage(text) {
  message.textContent = text;
}

function runId() {
  const value = runIdInput.value;
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(value)) throw new Error('runId: 1–64 символа A–Z, a–z, 0–9, _ или -');
  return value;
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `Ошибка HTTP ${response.status}`);
  return data;
}

function taskRow(task) {
  const item = document.createElement('li');
  item.className = 'list-group-item d-flex align-items-center gap-2 px-0 flex-wrap';

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.className = 'form-check-input m-0';
  checkbox.checked = task.done;
  checkbox.setAttribute('aria-label', `Выполнено: ${task.title}`);

  const title = document.createElement('span');
  title.className = 'flex-grow-1 text-break';
  if (task.done) title.classList.add('text-decoration-line-through', 'text-body-secondary');
  title.textContent = task.title;

  checkbox.addEventListener('change', async () => {
    const previous = task.done;
    checkbox.disabled = true;
    try {
      showMessage('');
      const updated = await api(`/api/tasks/${task.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ done: checkbox.checked }),
      });
      task.done = updated.done;
      checkbox.checked = updated.done;
      title.classList.toggle('text-decoration-line-through', updated.done);
      title.classList.toggle('text-body-secondary', updated.done);
    } catch (error) {
      checkbox.checked = previous;
      showMessage(error.message);
    } finally {
      checkbox.disabled = false;
    }
  });

  const runIdLabel = document.createElement('span');
  runIdLabel.className = 'badge text-bg-light border';
  runIdLabel.textContent = task.runId;

  const edit = document.createElement('button');
  edit.type = 'button';
  edit.className = 'btn btn-sm btn-outline-secondary';
  edit.textContent = 'Изменить';
  edit.addEventListener('click', () => {
    const updated = prompt('Новое название дела', task.title);
    if (updated === null) return;
    act(async () => {
      const saved = await api(`/api/tasks/${task.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ title: updated }),
      });
      task.title = saved.title;
      title.textContent = saved.title;
      checkbox.setAttribute('aria-label', `Выполнено: ${saved.title}`);
    });
  });

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'btn btn-sm btn-outline-danger';
  remove.textContent = 'Удалить';
  remove.addEventListener('click', () => act(async () => {
    await api(`/api/tasks/${task.id}/`, { method: 'DELETE' });
    item.remove();
    empty.hidden = tasksList.childElementCount > 0;
  }));

  item.append(checkbox, title, runIdLabel, edit, remove);
  return item;
}

async function loadTasks() {
  const selectedRunId = runId();
  const tasks = await api(`/api/tasks/?runId=${encodeURIComponent(selectedRunId)}`);
  tasksList.replaceChildren(...tasks.map(taskRow));
  empty.hidden = tasks.length > 0;
  shownRunId = selectedRunId;
}

async function act(action) {
  try {
    showMessage('');
    await action();
  } catch (error) {
    showMessage(error.message);
  }
}

authForm.addEventListener('submit', (event) => {
  event.preventDefault();
  act(async () => {
    token = tokenInput.value;
    const profile = await api('/api/author/');
    author.textContent = `${profile.fullName} (${profile.login})`;
    tokenInput.value = '';
    authForm.hidden = true;
    workspace.hidden = false;
    await loadTasks();
  });
});

document.querySelector('#logout').addEventListener('click', () => {
  token = '';
  workspace.hidden = true;
  authForm.hidden = false;
  tasksList.replaceChildren();
  shownRunId = null;
  showMessage('');
});

document.querySelector('#load').addEventListener('click', () => act(loadTasks));

document.querySelector('#create-form').addEventListener('submit', (event) => {
  event.preventDefault();
  act(async () => {
    const currentRunId = runId();
    const created = await api('/api/tasks/', {
      method: 'POST',
      body: JSON.stringify({ title: titleInput.value, runId: currentRunId }),
    });
    titleInput.value = '';
    if (shownRunId === currentRunId) {
      tasksList.append(taskRow(created));
      empty.hidden = true;
    } else {
      await loadTasks();
    }
  });
});
