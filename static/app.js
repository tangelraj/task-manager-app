// helper to create bootstrap alerts (auto dismiss)
function showAlert(message, type = "success", timeout = 3000) {
  const container = document.getElementById("alert-container");
  const wrapper = document.createElement("div");
  wrapper.innerHTML = `
    <div class="alert alert-${type} alert-dismissible fade show" role="alert">
      ${message}
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    </div>`;
  container.appendChild(wrapper);
  if (timeout) {
    setTimeout(() => {
      try { bootstrap.Alert.getOrCreateInstance(wrapper.querySelector('.alert')).close(); } catch(e){ /* ignore */ }
    }, timeout);
  }
}

// render a single task row (returns DOM element)
function renderTaskRow(task) {
  const tr = document.createElement("tr");
  tr.id = `task-row-${task.id}`;

  const checkboxTd = document.createElement("td");
  checkboxTd.innerHTML = `<input class="form-check-input task-complete-checkbox" type="checkbox" data-id="${task.id}" ${task.completed ? "checked" : ""}>`;

  const titleTd = document.createElement("td");
  titleTd.textContent = task.title;
  if (task.completed) titleTd.classList.add("text-decoration-line-through", "text-muted");

  const descTd = document.createElement("td");
  descTd.textContent = task.description;
  if (task.completed) descTd.classList.add("text-decoration-line-through", "text-muted");

  const createdTd = document.createElement("td");
  // show just date portion for compactness
  createdTd.textContent = (new Date(task.created_at)).toISOString().split("T")[0];

  const actionsTd = document.createElement("td");
  actionsTd.innerHTML = `<button class="btn btn-sm btn-danger btn-delete" data-id="${task.id}">Delete</button>`;

  tr.appendChild(checkboxTd);
  tr.appendChild(titleTd);
  tr.appendChild(descTd);
  tr.appendChild(createdTd);
  tr.appendChild(actionsTd);

  return tr;
}

// append a task to the table (at top)
function prependTaskToTable(task) {
  const tbody = document.getElementById("tasks-table-body");
  // if "no tasks yet" row exists, clear it
  if (tbody.children.length === 1 && tbody.children[0].textContent.includes("No tasks yet")) {
    tbody.innerHTML = "";
  }
  const tr = renderTaskRow(task);
  // insert at beginning
  tbody.insertBefore(tr, tbody.firstChild);
}

// fetch tasks and re-render table (used by Refresh button)
async function fetchAndRenderTasks() {
  try {
    const res = await fetch("/api/tasks");
    if (!res.ok) throw new Error("Failed to fetch tasks");
    const tasks = await res.json();
    const tbody = document.getElementById("tasks-table-body");
    tbody.innerHTML = "";
    if (tasks.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="text-center py-3">No tasks yet — add your first task!</td></tr>`;
      return;
    }
    tasks.forEach(t => {
      const tr = renderTaskRow(t);
      tbody.appendChild(tr);
    });
  } catch (err) {
    console.error(err);
    showAlert("Could not load tasks. See console for details.", "danger");
  }
}

// handle submit - create task
document.getElementById("task-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const titleEl = document.getElementById("title");
  const descEl = document.getElementById("description");
  const payload = {
    title: titleEl.value.trim(),
    description: descEl.value.trim()
  };
  if (!payload.title) {
    showAlert("Title is required", "warning");
    return;
  }

  try {
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (res.status === 201) {
      const newTask = await res.json();
      prependTaskToTable(newTask);
      titleEl.value = "";
      descEl.value = "";
      showAlert("Task added", "success");
    } else {
      const err = await res.json();
      showAlert(err.error || "Could not create task", "danger");
    }
  } catch (err) {
    console.error(err);
    showAlert("Network error while creating task", "danger");
  }
});

// event delegation for delete & toggle
document.getElementById("tasks-table-body").addEventListener("click", async (e) => {
  const deleteBtn = e.target.closest(".btn-delete");
  if (deleteBtn) {
    const id = deleteBtn.dataset.id;
    if (!confirm("Delete this task?")) return;
    try {
      const res = await fetch(`/api/tasks/${id}`, { method: "DELETE" });
      if (res.ok) {
        const row = document.getElementById(`task-row-${id}`);
        if (row) row.remove();
        showAlert("Task deleted", "success");
      } else {
        const err = await res.json();
        showAlert(err.error || "Delete failed", "danger");
      }
    } catch (err) {
      console.error(err);
      showAlert("Network error while deleting", "danger");
    }
    return;
  }
});

// handle checkbox toggle
document.getElementById("tasks-table-body").addEventListener("change", async (e) => {
  const checkbox = e.target.closest(".task-complete-checkbox");
  if (!checkbox) return;
  const id = checkbox.dataset.id;
  try {
    const res = await fetch(`/api/tasks/${id}/toggle`, { method: "POST" });
    if (res.ok) {
      const result = await res.json();
      const row = document.getElementById(`task-row-${id}`);
      if (row) {
        const titleTd = row.children[1];
        const descTd = row.children[2];
        if (result.completed) {
          titleTd.classList.add("text-decoration-line-through", "text-muted");
          descTd.classList.add("text-decoration-line-through", "text-muted");
          showAlert("Marked completed", "info");
        } else {
          titleTd.classList.remove("text-decoration-line-through", "text-muted");
          descTd.classList.remove("text-decoration-line-through", "text-muted");
          showAlert("Marked incomplete", "secondary");
        }
      }
    } else {
      const err = await res.json();
      showAlert(err.error || "Toggle failed", "danger");
    }
  } catch (err) {
    console.error(err);
    showAlert("Network error while toggling", "danger");
  }
});

// refresh button
document.getElementById("refresh-btn").addEventListener("click", () => {
  fetchAndRenderTasks();
});

// initial attachment: nothing else needed since server provided initial tasks via Jinja
