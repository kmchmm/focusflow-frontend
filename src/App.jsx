import { useEffect, useState } from "react";

export default function App() {
  const [task, setTask] = useState("");
  const [tasks, setTasks] = useState([]);
  const [seconds, setSeconds] = useState(300); // global 5-min timer
  const [running, setRunning] = useState(false);
  const [selectedTask, setSelectedTask] = useState(0);
  const [inputMinutes, setInputMinutes] = useState(5);
  const [alert, setAlert] = useState("");
  const [taskTimers, setTaskTimers] = useState({}); // track elapsed per task locally

  // VITE environment variable for backend
  const API_URL = import.meta.env.VITE_API_URL;

  // Fetch tasks from backend on load
  useEffect(() => {
    fetchTasks();
  }, []);

  const fetchTasks = () => {
    fetch(`${API_URL}/tasks`)
      .then((res) => res.json())
      .then((data) => {
        setTasks(data);
        // Initialize local taskTimers if empty
        const timers = {};
        data.forEach((_, i) => {
          timers[i] = taskTimers[i] || 0;
        });
        setTaskTimers(timers);
        // If no selection yet or invalid, select first task
        if (selectedTask === null || selectedTask >= data.length) setSelectedTask(0);
      })
      .catch((err) => console.error("Failed to fetch tasks:", err));
  };

  // Timer logic
  useEffect(() => {
    if (!running || selectedTask === null) return;

    const timer = setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) {
          clearInterval(timer);
          finishSession();
          return 0;
        }
        // Increment current task's local timer
        setTaskTimers((prev) => ({
          ...prev,
          [selectedTask]: (prev[selectedTask] || 0) + 1,
        }));
        return s - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [running, selectedTask]);

  // Add task (backend)
  const addTask = () => {
    if (!task.trim()) return;

    fetch(`${API_URL}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: task }),
    })
      .then((res) => res.json())
      .then((data) => {
        setTasks(data);
        const timers = { ...taskTimers, [data.length - 1]: 0 };
        setTaskTimers(timers);
        setTask("");
        if (!running) setSelectedTask(data.length - 1);
      })
      .catch((err) => console.error("Failed to add task:", err));
  };

  const finishSession = () => {
    setRunning(false);
    if (selectedTask !== null) updateTaskSession(selectedTask);
    setSeconds(inputMinutes * 60);
  };

  const pauseSession = () => {
    setRunning(false);
    if (selectedTask !== null) updateTaskSession(selectedTask);
  };

  const restartSession = () => {
    setSeconds(inputMinutes * 60);
    setRunning(false);
    // Reset all taskTimers locally
    const resetTimers = {};
    tasks.forEach((_, i) => {
      resetTimers[i] = 0;
    });
    setTaskTimers(resetTimers);
    // Reset backend lastSession to 0 for all tasks
    tasks.forEach((_, i) => updateTaskSession(i, 0));
  };

  // Update task session
  const updateTaskSession = (id, value = null) => {
    const lastSession = value !== null ? value : taskTimers[id] || 0;
    fetch(`${API_URL}/tasks/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lastSession }),
    })
      .then(() => fetchTasks())
      .catch((err) => console.error("Failed to update task:", err));
  };

  const setTimerMinutes = () => {
    const mins = parseInt(inputMinutes);
    if (!isNaN(mins) && mins > 0) {
      setSeconds(mins * 60);
      setRunning(false);
    }
  };

  const handleStartPause = () => {
    if (running) {
      pauseSession();
      return;
    }
    if (tasks.length > 1 && selectedTask === null) {
      setAlert("Please select a task before starting!");
      return;
    }
    setAlert("");
    setRunning(true);
  };

  console.log("API_URL:", API_URL);

  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  const progress = ((inputMinutes * 60 - seconds) / (inputMinutes * 60)) * 100;

  return (
    <div style={{ minHeight: "100vh", display: "flex", justifyContent: "center", alignItems: "center", background: "#0f172a", color: "#e5e7eb", fontFamily: "'Segoe UI', sans-serif", padding: "20px" }}>
      <div style={{ width: "100%", maxWidth: "600px", background: "rgba(255,255,255,0.05)", padding: "32px", borderRadius: "20px", textAlign: "center", border: "1px solid rgba(255,255,255,0.1)", boxShadow: "0 8px 20px rgba(0,0,0,0.3)" }}>
        <h1 style={{ marginBottom: "24px", fontSize: "38px", fontWeight: "700" }}>FocusFlow</h1>

        {/* Timer Input */}
        <div style={{ marginBottom: "24px", display: "flex", justifyContent: "center", gap: "12px" }}>
          <input type="number" min="1" value={inputMinutes} onChange={(e) => setInputMinutes(e.target.value)} style={{ width: "80px", padding: "10px", borderRadius: "10px", border: "1px solid #94a3b8", fontSize: "16px", textAlign: "center", background: "#1e293b", color: "#e5e7eb" }} />
          <button onClick={setTimerMinutes} style={{ padding: "10px 18px", borderRadius: "10px", border: "none", background: "#3b82f6", color: "white", cursor: "pointer", fontSize: "16px" }}>Set Timer</button>
        </div>

        {/* Tasks */}
        <div style={{ marginBottom: "16px", textAlign: "left" }}>
          <h2 style={{ fontSize: "20px", marginBottom: "12px" }}>Tasks</h2>
          <div style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
            <input value={task} onChange={(e) => setTask(e.target.value)} placeholder="New task..." style={{ flex: 1, padding: "10px", borderRadius: "10px", border: "1px solid #94a3b8", fontSize: "16px", background: "#1e293b", color: "#e5e7eb" }} />
            <button onClick={addTask} style={{ padding: "10px 20px", borderRadius: "10px", border: "none", background: "#3b82f6", color: "white", cursor: "pointer", fontSize: "16px" }}>Add</button>
          </div>

          {tasks.map((t, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px", fontSize: "18px", borderRadius: "10px", marginBottom: "8px", background: selectedTask === i ? "#334155" : "#1e293b", cursor: i === 0 && tasks.length > 1 ? "not-allowed" : "pointer", overflow: "hidden" }} onClick={() => i !== 0 || tasks.length === 1 ? setSelectedTask(i) : null}>
              <label style={{ display: "flex", alignItems: "center", gap: "12px", flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                <input type="radio" name="selectedTask" checked={selectedTask === i} onChange={() => i !== 0 || tasks.length === 1 ? setSelectedTask(i) : null} disabled={i === 0 && tasks.length > 1} />
                {t.name}
              </label>
              <span style={{ fontSize: "16px", color: "#94a3b8", marginLeft: "12px", flexShrink: 0 }}>
                Last session: {taskTimers[i] || 0}s
              </span>
            </div>
          ))}
        </div>

        {/* Alert */}
        {alert && <div style={{ marginBottom: "16px", color: "#f87171", fontWeight: "bold", fontSize: "16px" }}>{alert}</div>}

        {/* Timer */}
        <div style={{ marginBottom: "32px" }}>
          <div style={{ width: "220px", height: "220px", borderRadius: "50%", margin: "0 auto 12px", display: "flex", justifyContent: "center", alignItems: "center", fontSize: "50px", fontWeight: "700", background: `conic-gradient(#22c55e ${progress}%, #1e293b 0)` }}>
            {Math.floor(seconds / 60).toString().padStart(2, "0")}:{(seconds % 60).toString().padStart(2, "0")}
          </div>
          <p style={{ color: "#94a3b8", fontSize: "18px", textAlign: "center" }}>
            Time remaining: {Math.floor(seconds / 60).toString().padStart(2, "0")}:{(seconds % 60).toString().padStart(2, "0")}
          </p>
        </div>

        {/* Buttons */}
        <div style={{ display: "flex", justifyContent: "center", gap: "20px" }}>
          <button onClick={handleStartPause} style={{ padding: "14px 28px", borderRadius: "12px", border: "none", background: "#22c55e", color: "white", cursor: "pointer", fontSize: "18px" }}>
            {running ? "Pause" : "Start"}
          </button>
          <button onClick={restartSession} style={{ padding: "14px 28px", borderRadius: "12px", border: "none", background: "#ef4444", color: "white", cursor: "pointer", fontSize: "18px" }}>
            Restart
          </button>
        </div>
      </div>
    </div>
  );
}
