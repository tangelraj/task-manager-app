from flask import Flask, render_template, request, jsonify
import sqlite3
import datetime
import os

DB_PATH = "tasks.db"

app = Flask(__name__)

def get_db_connection():
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    if not os.path.exists(DB_PATH):
        conn = get_db_connection()
        conn.execute("""
            CREATE TABLE IF NOT EXISTS tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                description TEXT,
                completed INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            )
        """)
        conn.commit()
        conn.close()

def row_to_dict(row):
    return {
        "id": row["id"],
        "title": row["title"],
        "description": row["description"] or "",
        "completed": bool(row["completed"]),
        "created_at": row["created_at"]
    }

# initialize DB on startup
init_db()

# Home page (Jinja2 renders initial tasks)
@app.route("/")
def index():
    conn = get_db_connection()
    rows = conn.execute("SELECT * FROM tasks ORDER BY id DESC").fetchall()
    tasks = [row_to_dict(r) for r in rows]
    conn.close()
    return render_template("index.html", title="Task Manager", tasks=tasks)

# API: get all tasks
@app.route("/api/tasks", methods=["GET"])
def get_tasks():
    conn = get_db_connection()
    rows = conn.execute("SELECT * FROM tasks ORDER BY id DESC").fetchall()
    tasks = [row_to_dict(r) for r in rows]
    conn.close()
    return jsonify(tasks)

# API: create new task (expects JSON with 'title' and optional 'description')
@app.route("/api/tasks", methods=["POST"])
def create_task():
    data = request.get_json(force=True, silent=True)
    if not data:
        return jsonify({"error": "Invalid JSON"}), 400

    title = (data.get("title") or "").strip()
    description = (data.get("description") or "").strip()

    if not title:
        return jsonify({"error": "Title is required"}), 400

    created_at = datetime.datetime.utcnow().isoformat() + "Z"
    conn = get_db_connection()
    cur = conn.cursor()
    cur.execute(
        "INSERT INTO tasks (title, description, completed, created_at) VALUES (?, ?, 0, ?)",
        (title, description, created_at)
    )
    conn.commit()
    task_id = cur.lastrowid
    conn.close()

    new_task = {
        "id": task_id,
        "title": title,
        "description": description,
        "completed": False,
        "created_at": created_at
    }
    return jsonify(new_task), 201

# API: delete task
@app.route("/api/tasks/<int:task_id>", methods=["DELETE"])
def delete_task(task_id):
    conn = get_db_connection()
    cur = conn.cursor()
    cur.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
    conn.commit()
    deleted = cur.rowcount > 0
    conn.close()
    if not deleted:
        return jsonify({"error": "Task not found"}), 404
    return jsonify({"deleted": True})

# API: toggle completed
@app.route("/api/tasks/<int:task_id>/toggle", methods=["POST"])
def toggle_task(task_id):
    conn = get_db_connection()
    cur = conn.cursor()
    cur.execute("SELECT completed FROM tasks WHERE id = ?", (task_id,))
    row = cur.fetchone()
    if not row:
        conn.close()
        return jsonify({"error": "Task not found"}), 404
    new_val = 0 if row["completed"] else 1
    cur.execute("UPDATE tasks SET completed = ? WHERE id = ?", (new_val, task_id))
    conn.commit()
    conn.close()
    return jsonify({"id": task_id, "completed": bool(new_val)})

if __name__ == "__main__":
    app.run(debug=True)
