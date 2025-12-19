const apiBase = '/api';

const taskForm = document.getElementById('task-form');
const editForm = document.getElementById('edit-form');
const tasksBody = document.getElementById('tasks-body');
const refreshBtn = document.getElementById('refresh-btn');
const toastEl = document.getElementById('toast');
const toastBody = document.getElementById('toast-body');
const toast = toastEl ? new bootstrap.Toast(toastEl) : null;

const editModalEl = document.getElementById('editModal');
const editModal = editModalEl ? new bootstrap.Modal(editModalEl) : null;

function showToast(message, isError = false) {
  if (!toastEl) return;
  toastEl.classList.remove('text-bg-success', 'text-bg-danger');
  toastEl.classList.add(isError ? 'text-bg-danger' : 'text-bg-success');
  toastBody.textContent = message;
  toast.show();
}

function formatDate(isoString) {
  if (!isoString) return '-';
  const d = new Date(isoString);
  return d.toLocaleString();
}

async function fetchJson(url, options = {}) {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
    },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text();
    let message = 'Request failed';
    try {
      const data = JSON.parse(text);
      message = data.error || message;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  if (res.status === 204) return null;
  return res.json();
}

async function loadTasks() {
  try {
    const items = await fetchJson(`${apiBase}/items`);
    if (!items.length) {
      tasksBody.innerHTML =
        '<tr><td colspan="4" class="text-center py-4 text-muted">No tasks yet. Add your first task.</td></tr>';
      return;
    }

    tasksBody.innerHTML = items
      .map(
        (item) => `
      <tr data-id="${item._id}">
        <td>
          <div class="fw-semibold">${item.title}</div>
          ${
            item.description
              ? `<div class="small text-muted text-truncate" style="max-width: 320px;">${item.description}</div>`
              : ''
          }
        </td>
        <td>
          <span class="badge bg-${
            item.status === 'Done'
              ? 'success'
              : item.status === 'In Progress'
              ? 'warning text-dark'
              : 'secondary'
          }">
            ${item.status}
          </span>
        </td>
        <td class="small text-muted">${formatDate(item.createdAt)}</td>
        <td class="text-end">
          <button class="btn btn-sm btn-outline-primary me-2 btn-edit">
            <i class="fa-solid fa-pen-to-square"></i>
          </button>
          <button class="btn btn-sm btn-outline-danger btn-delete">
            <i class="fa-solid fa-trash"></i>
          </button>
        </td>
      </tr>
    `
      )
      .join('');
  } catch (err) {
    console.error(err);
    tasksBody.innerHTML = `<tr><td colspan="4" class="text-center text-danger py-4">${err.message}</td></tr>`;
  }
}

taskForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!taskForm.checkValidity()) {
    taskForm.classList.add('was-validated');
    return;
  }
  const payload = {
    title: document.getElementById('title').value.trim(),
    description: document.getElementById('description').value.trim(),
    status: document.getElementById('status').value,
  };
  try {
    await fetchJson(`${apiBase}/items`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    taskForm.reset();
    taskForm.classList.remove('was-validated');
    await loadTasks();
    showToast('Task created successfully');
  } catch (err) {
    showToast(err.message, true);
  }
});

refreshBtn?.addEventListener('click', () => {
  loadTasks();
});

tasksBody?.addEventListener('click', (e) => {
  const row = e.target.closest('tr[data-id]');
  if (!row) return;
  const id = row.getAttribute('data-id');

  if (e.target.closest('.btn-edit')) {
    const title = row.querySelector('.fw-semibold')?.textContent.trim() || '';
    const description = row.querySelector('.small.text-muted')?.textContent.trim() || '';
    const statusText = row.querySelector('.badge')?.textContent.trim() || 'Pending';

    document.getElementById('edit-id').value = id;
    document.getElementById('edit-title').value = title;
    document.getElementById('edit-description').value = description;
    document.getElementById('edit-status').value = statusText;

    editForm.classList.remove('was-validated');
    editModal?.show();
  }

  if (e.target.closest('.btn-delete')) {
    if (!confirm('Are you sure you want to delete this task?')) return;
    deleteTask(id);
  }
});

async function deleteTask(id) {
  try {
    await fetchJson(`${apiBase}/items/${id}`, { method: 'DELETE' });
    await loadTasks();
    showToast('Task deleted');
  } catch (err) {
    showToast(err.message, true);
  }
}

document.getElementById('save-edit-btn')?.addEventListener('click', async () => {
  if (!editForm.checkValidity()) {
    editForm.classList.add('was-validated');
    return;
  }
  const id = document.getElementById('edit-id').value;
  const payload = {
    title: document.getElementById('edit-title').value.trim(),
    description: document.getElementById('edit-description').value.trim(),
    status: document.getElementById('edit-status').value,
  };
  try {
    await fetchJson(`${apiBase}/items/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    editModal?.hide();
    await loadTasks();
    showToast('Task updated');
  } catch (err) {
    showToast(err.message, true);
  }
});

document.addEventListener('DOMContentLoaded', () => {
  loadTasks();
});


