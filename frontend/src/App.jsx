
import { useEffect, useState } from "react";

// Send requests to the Flask backend
async function request(path, options = {}) {
  const response = await fetch(`http://localhost:5000/api${path}`, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.headers || {}),
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
  });

  return readResponse(response);
}

// Handle responses from the backend
async function readResponse(response) {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      data.error ||
      (data.errors ? JSON.stringify(data.errors) : null) ||
      `Request failed (${response.status})`;

    throw new Error(message);
  }

  return data;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [csrfToken, setCsrfToken] = useState("");
  const [authMode, setAuthMode] = useState("login");

  const [authForm, setAuthForm] = useState({
    username: "",
    email: "",
    password: "",
  });

  const [workouts, setWorkouts] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);

  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    duration_minutes: 30,
    notes: "",
  });

  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Get a CSRF token
  async function refreshCsrf() {
    const data = await request("/csrf-token");

    setCsrfToken(data.csrf_token);

    return data.csrf_token;
  }

  // Send requests that create, update or delete data
  async function mutation(path, method, body) {
    let token = csrfToken;

    if (!token) {
      token = await refreshCsrf();
    }

    return request(path, {
      method,
      headers: {
        "X-CSRF-Token": token,
      },
      ...(body !== undefined
        ? { body: JSON.stringify(body) }
        : {}),
    });
  }

  // Load workouts from the backend
  async function loadWorkouts(requestedPage = page) {
    const data = await request(
      `/workouts?page=${requestedPage}&per_page=5`
    );

    setWorkouts(data.workouts);
    setPage(data.current_page);
    setPages(Math.max(data.pages, 1));
  }

  // Check whether the user is already logged in
  useEffect(() => {
    async function checkSession() {
      try {
        await refreshCsrf();

        const data = await request("/check_session");

        if (data.authenticated) {
          setUser(data.user);
        } else {
          setUser(null);
        }
      } catch (err) {
        setError(err.message);
      }
    }

    checkSession();
  }, []);

  // Load workouts when a user logs in
  useEffect(() => {
    if (!user) {
      setWorkouts([]);
      return;
    }

    async function fetchWorkouts() {
      try {
        await loadWorkouts(1);
      } catch (err) {
        setError(err.message);
      }
    }

    fetchWorkouts();
  }, [user]);

  // Update login and registration form fields
  function updateAuthField(event) {
    setAuthForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  // Handle login and registration
  async function submitAuth(event) {
    event.preventDefault();

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const token = csrfToken || await refreshCsrf();

      const endpoint =
        authMode === "login" ? "/login" : "/register";

      const payload =
        authMode === "login"
          ? {
              email: authForm.email,
              password: authForm.password,
            }
          : authForm;

      const data = await request(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": token,
        },
        body: JSON.stringify(payload),
      });

      setUser(data.user);
      setCsrfToken(data.csrf_token);

      setAuthForm({
        username: "",
        email: "",
        password: "",
      });

      setMessage(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // Log out
  async function logout() {
    setError("");

    try {
      await mutation("/logout", "DELETE");

      setUser(null);
      setCsrfToken("");
      setMessage("You have logged out.");
    } catch (err) {
      setError(err.message);
    }
  }

  // Update workout form fields
  function updateWorkoutField(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  // Create or update a workout
  async function submitWorkout(event) {
    event.preventDefault();

    setError("");
    setMessage("");

    const payload = {
      date: form.date,
      duration_minutes: Number(form.duration_minutes),
      notes: form.notes,
    };

    try {
      if (editingId) {
        await mutation(`/workouts/${editingId}`, "PATCH", payload);

        setMessage("Workout updated.");
      } else {
        await mutation("/workouts", "POST", payload);

        setMessage("Workout created.");
      }

      setEditingId(null);

      setForm({
        date: new Date().toISOString().slice(0, 10),
        duration_minutes: 30,
        notes: "",
      });

      await loadWorkouts(1);
    } catch (err) {
      setError(err.message);
    }
  }

  // Load a workout into the form for editing
  function beginEdit(workout) {
    setEditingId(workout.id);

    setForm({
      date: workout.date,
      duration_minutes: workout.duration_minutes,
      notes: workout.notes,
    });

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  // Delete a workout
  async function deleteWorkout(id) {
    if (!window.confirm("Delete this workout?")) {
      return;
    }

    setError("");

    try {
      await mutation(`/workouts/${id}`, "DELETE");

      setMessage("Workout deleted.");

      await loadWorkouts(page);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="page-shell">

      {/* Header */}
      <header className="topbar">
        <div>
          <p className="eyebrow">PERSONAL FITNESS</p>
          <h1>Workout Tracker</h1>
        </div>

        {user && (
          <div className="user-area">
            <span>Hi, {user.username}</span>

            <button
              className="button button-quiet"
              onClick={logout}
            >
              Log out
            </button>
          </div>
        )}
      </header>

      {/* Success and error messages */}
      {message && (
        <div className="notice success">{message}</div>
      )}

      {error && (
        <div className="notice error">{error}</div>
      )}

      {/* Login and registration */}
      {!user ? (
        <section className="auth-card">

          <p className="eyebrow">WELCOME</p>

          <h2>
            {authMode === "login"
              ? "Sign in to your account"
              : "Create your account"}
          </h2>

          <p className="muted">
            Your workouts are private to your account.
          </p>

          <form onSubmit={submitAuth} className="form-stack">

            {authMode === "register" && (
              <label>
                Username

                <input
                  name="username"
                  value={authForm.username}
                  onChange={updateAuthField}
                  minLength="3"
                  maxLength="40"
                  required
                />
              </label>
            )}

            <label>
              Email

              <input
                type="email"
                name="email"
                value={authForm.email}
                onChange={updateAuthField}
                required
              />
            </label>

            <label>
              Password

              <input
                type="password"
                name="password"
                value={authForm.password}
                onChange={updateAuthField}
                minLength="8"
                required
              />
            </label>

            <button
              className="button button-primary"
              disabled={busy}
            >
              {busy
                ? "Please wait..."
                : authMode === "login"
                  ? "Sign in"
                  : "Create account"}
            </button>

          </form>

          <p className="switch-auth">
            {authMode === "login"
              ? "New here?"
              : "Already registered?"}{" "}

            <button
              className="text-button"
              onClick={() => {
                setAuthMode(
                  authMode === "login" ? "register" : "login"
                );

                setError("");
              }}
            >
              {authMode === "login"
                ? "Create an account"
                : "Sign in"}
            </button>
          </p>

        </section>
      ) : (
        <>
          {/* Dashboard introduction */}
          <section className="intro">

            <div>
              <p className="eyebrow">YOUR ACTIVITY</p>

              <h2>Make every session count.</h2>

              <p className="muted">
                Add a workout and keep track of your progress.
              </p>
            </div>

            <div className="stat-card">
              <span className="muted">
                Workouts on this page
              </span>

              <strong>{workouts.length}</strong>
            </div>

          </section>

          <section className="content-grid">

            {/* Workout form */}
            <form
              className="panel form-stack"
              onSubmit={submitWorkout}
            >

              <div>
                <p className="eyebrow">
                  {editingId ? "EDIT ENTRY" : "NEW ENTRY"}
                </p>

                <h2>
                  {editingId
                    ? "Update workout"
                    : "Log a workout"}
                </h2>
              </div>

              <label>
                Date

                <input
                  type="date"
                  name="date"
                  value={form.date}
                  onChange={updateWorkoutField}
                  required
                />
              </label>

              <label>
                Duration (minutes)

                <input
                  type="number"
                  name="duration_minutes"
                  min="1"
                  max="1440"
                  value={form.duration_minutes}
                  onChange={updateWorkoutField}
                  required
                />
              </label>

              <label>
                Notes

                <textarea
                  name="notes"
                  rows="4"
                  maxLength="500"
                  value={form.notes}
                  onChange={updateWorkoutField}
                  placeholder="What did you work on?"
                />
              </label>

              <button className="button button-primary">
                {editingId ? "Save changes" : "Add workout"}
              </button>

              {editingId && (
                <button
                  type="button"
                  className="button button-quiet"
                  onClick={() => {
                    setEditingId(null);

                    setForm({
                      date: new Date().toISOString().slice(0, 10),
                      duration_minutes: 30,
                      notes: "",
                    });
                  }}
                >
                  Cancel editing
                </button>
              )}

            </form>

            {/* Workout history */}
            <section className="panel">

              <div className="section-heading">

                <div>
                  <p className="eyebrow">WORKOUT HISTORY</p>
                  <h2>Your workouts</h2>
                </div>

                <span className="muted small">
                  Page {page} of {pages}
                </span>

              </div>

              {workouts.length === 0 ? (
                <div className="empty-state">

                  <span className="empty-icon">＋</span>

                  <h3>No workouts yet</h3>

                  <p className="muted">
                    Your first workout will appear here.
                  </p>

                </div>
              ) : (
                <div className="workout-list">

                  {workouts.map((workout) => (
                    <article
                      className="workout-item"
                      key={workout.id}
                    >

                      <div className="workout-date">

                        <span className="date-dot" />

                        <span>
                          {new Date(
                            `${workout.date}T00:00:00`
                          ).toLocaleDateString()}
                        </span>

                      </div>

                      <h3>
                        {workout.duration_minutes} minute session
                      </h3>

                      <p className="muted">
                        {workout.notes || "No notes added."}
                      </p>

                      <div className="item-actions">

                        <button
                          className="text-button"
                          onClick={() => beginEdit(workout)}
                        >
                          Edit
                        </button>

                        <button
                          className="text-button danger-text"
                          onClick={() => deleteWorkout(workout.id)}
                        >
                          Delete
                        </button>

                      </div>

                    </article>
                  ))}

                </div>
              )}

              {/* Pagination */}
              <div className="pagination">

                <button
                  className="button button-quiet"
                  disabled={page <= 1}
                  onClick={() => loadWorkouts(page - 1)}
                >
                  ← Previous
                </button>

                <span className="muted small">
                  {page} / {pages}
                </span>

                <button
                  className="button button-quiet"
                  disabled={page >= pages}
                  onClick={() => loadWorkouts(page + 1)}
                >
                  Next →
                </button>

              </div>

            </section>

          </section>
        </>
      )}

      <footer>
        Workout Tracker · Flask sessions · React + Vite
      </footer>

    </main>
  );
}
