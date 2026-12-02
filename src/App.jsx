import React, { useState, useEffect, useRef } from "react";
import {
  API_URL,
  fetchAllUsers,
  createUser,
  updateUser,
  deleteUser,
} from "./api/userApi";
import "./App.css";

const INITIAL_FORM = {
  name: "",
  email: "",
  age: "",
  role: "student",
};

function getErrorMessage(error, fallback) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    fallback
  );
}

function App() {
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [editingUser, setEditingUser] = useState(null);

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [statusMessage, setStatusMessage] = useState({ type: "", text: "" });
  const [brokenImages, setBrokenImages] = useState({});
  const [previewModal, setPreviewModal] = useState(null);

  const fileInputRef = useRef(null);

  useEffect(() => {
    loadUsers();
  }, []);

  // Revoke temporary blob preview URLs when changed or unmounted
  useEffect(() => {
    return () => {
      if (imagePreview && imagePreview.startsWith("blob:")) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  const showTemporarySuccess = (text) => {
    setStatusMessage({ type: "success", text });
    setTimeout(() => {
      setStatusMessage((current) =>
        current.type === "success" && current.text === text
          ? { type: "", text: "" }
          : current
      );
    }, 4000);
  };

  const loadUsers = async () => {
    setLoading(true);
    try {
      const data = await fetchAllUsers();
      setUsers(Array.isArray(data) ? data : []);
      setBrokenImages({});
      setStatusMessage((prev) =>
        prev.type === "error" ? { type: "", text: "" } : prev
      );
    } catch (error) {
      console.error("Error fetching students:", error);
      setStatusMessage({
        type: "error",
        text: `Unable to fetch students from ${API_URL}. Ensure the backend server is running.`,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setStatusMessage({
        type: "error",
        text: "Only image files are allowed.",
      });
      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setStatusMessage({
        type: "error",
        text: "Image size must be 5 MB or smaller.",
      });
      e.target.value = "";
      return;
    }

    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setStatusMessage((prev) =>
      prev.type === "error" ? { type: "", text: "" } : prev
    );
  };

  const clearSelectedFile = () => {
    setImageFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setImagePreview(editingUser?.imageUrl || "");
  };

  const resetForm = () => {
    setFormData(INITIAL_FORM);
    setImageFile(null);
    setImagePreview("");
    setEditingUser(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleEditClick = (user) => {
    setEditingUser(user);
    setFormData({
      name: user.name || "",
      email: user.email || "",
      age: user.age ?? "",
      role: user.role || "student",
    });
    setImageFile(null);
    setImagePreview(user.imageUrl || "");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setStatusMessage({ type: "", text: "" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.name.trim() || !formData.email.trim() || !formData.age) {
      setStatusMessage({
        type: "error",
        text: "Please fill in all required fields.",
      });
      return;
    }

    setSubmitting(true);
    setStatusMessage({ type: "", text: "" });

    try {
      const payload = new FormData();
      payload.append("name", formData.name.trim());
      payload.append("email", formData.email.trim());
      payload.append("age", String(Number(formData.age)));
      payload.append("role", formData.role);
      if (imageFile) {
        payload.append("image", imageFile);
      }

      if (editingUser) {
        const id = editingUser._id || editingUser.id;
        const data = await updateUser(id, payload);
        const updatedUser = data.user || data;

        setUsers((prev) =>
          prev.map((u) => ((u._id || u.id) === id ? updatedUser : u))
        );
        setBrokenImages((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        resetForm();
        showTemporarySuccess(
          data.message || `Student "${updatedUser.name}" updated successfully!`
        );
      } else {
        const data = await createUser(payload);
        const createdUser = data.user || data;

        setUsers((prev) => [createdUser, ...prev]);
        resetForm();
        showTemporarySuccess(
          data.message || `Student "${createdUser.name}" added successfully!`
        );
      }
    } catch (error) {
      console.error("Error saving student:", error);
      setStatusMessage({
        type: "error",
        text: getErrorMessage(
          error,
          editingUser ? "Failed to update student." : "Failed to add student."
        ),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id, userName) => {
    const confirmDelete = window.confirm(
      `Are you sure you want to delete "${userName || "this student"}"?`
    );
    if (!confirmDelete) return;

    setDeletingId(id);
    setStatusMessage({ type: "", text: "" });

    try {
      const data = await deleteUser(id, "admin");
      setUsers((prev) => prev.filter((user) => (user._id || user.id) !== id));

      if (editingUser && (editingUser._id || editingUser.id) === id) {
        resetForm();
      }

      showTemporarySuccess(
        data.message || `Student "${userName}" deleted successfully.`
      );
    } catch (error) {
      console.error("Error deleting student:", error);
      setStatusMessage({
        type: "error",
        text: getErrorMessage(error, "Failed to delete student."),
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="app-container">
      {/* Header */}
      <header className="app-header">
        <div className="brand">
          <div className="brand-icon">🎓</div>
          <div>
            <h1>PulseWorks</h1>
            <p className="subtitle">Student Management System</p>
          </div>
        </div>
        <div className="backend-badge">
          <span className="api-dot"></span>
          <span>
            API: <code>{API_URL}</code>
          </span>
        </div>
      </header>

      {/* Status Banners */}
      {statusMessage.text && (
        <div className={`notification-banner ${statusMessage.type}`}>
          <span>
            {statusMessage.type === "success" ? "✓" : "⚠"} {statusMessage.text}
          </span>
          <button
            className="close-btn"
            onClick={() => setStatusMessage({ type: "", text: "" })}
            aria-label="Close notification"
          >
            ×
          </button>
        </div>
      )}

      {/* Main Grid: Form + Students List */}
      <main className="main-content">
        {/* Form Section */}
        <section className={`card form-card ${editingUser ? "editing-mode" : ""}`}>
          <div className="card-header">
            <div className="form-header-row">
              <h2>{editingUser ? "Edit Student" : "Add New Student"}</h2>
              {editingUser && (
                <span className="editing-pill">Editing</span>
              )}
            </div>
            <p>
              {editingUser
                ? "Update student details or upload a new profile image"
                : "Enter student details and upload a profile photo"}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="user-form">
            {/* Profile Image Upload */}
            <div className="form-group">
              <label htmlFor="image">Profile Image</label>
              <div className="image-upload-box">
                <div className="image-preview-wrapper">
                  {imagePreview ? (
                    <img
                      src={imagePreview}
                      alt="Profile preview"
                      className="image-preview"
                    />
                  ) : (
                    <div className="image-placeholder">📷</div>
                  )}
                </div>
                <div className="image-upload-controls">
                  <input
                    ref={fileInputRef}
                    id="image"
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="file-input"
                  />
                  <div className="image-upload-actions">
                    <label htmlFor="image" className="btn btn-outline btn-sm">
                      {imagePreview ? "Change Image" : "Choose Image"}
                    </label>
                    {imageFile && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={clearSelectedFile}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <span className="file-hint">
                    {imageFile
                      ? imageFile.name
                      : editingUser?.imageUrl
                      ? "Current photo retained unless replaced"
                      : "PNG, JPG up to 5 MB (optional)"}
                  </span>
                </div>
              </div>
            </div>

            {/* Full Name */}
            <div className="form-group">
              <label htmlFor="name">
                Full Name <span className="required">*</span>
              </label>
              <input
                id="name"
                type="text"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                placeholder="Enter student name"
                required
                autoComplete="name"
              />
            </div>

            {/* Email */}
            <div className="form-group">
              <label htmlFor="email">
                Email <span className="required">*</span>
              </label>
              <input
                id="email"
                type="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                placeholder="Enter student email"
                required
                autoComplete="email"
              />
            </div>

            {/* Age */}
            <div className="form-group">
              <label htmlFor="age">
                Age <span className="required">*</span>
              </label>
              <input
                id="age"
                type="number"
                name="age"
                min="1"
                max="120"
                value={formData.age}
                onChange={handleInputChange}
                placeholder="Enter age"
                required
              />
            </div>

            {/* Role */}
            <div className="form-group">
              <label htmlFor="role">
                Role <span className="required">*</span>
              </label>
              <select
                id="role"
                name="role"
                value={formData.role}
                onChange={handleInputChange}
                required
              >
                <option value="student">student</option>
                <option value="admin">admin</option>
              </select>
            </div>

            {/* Action Buttons */}
            <div className="form-actions">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <span className="spinner"></span>
                    {editingUser ? "Updating..." : "Adding Student..."}
                  </>
                ) : editingUser ? (
                  "Update Student"
                ) : (
                  "Add Student"
                )}
              </button>
              {editingUser && (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={resetForm}
                  disabled={submitting}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Student List Section */}
        <section className="card list-card">
          <div className="card-header list-header">
            <div>
              <h2>All Students</h2>
              <p>Registered records in the system ({users.length})</p>
            </div>
            <button
              className="btn btn-outline"
              onClick={loadUsers}
              disabled={loading}
              title="Refresh list"
            >
              {loading ? "Refreshing..." : "↻ Refresh"}
            </button>
          </div>

          {loading && users.length === 0 ? (
            <div className="empty-state">
              <div className="spinner large"></div>
              <p>Loading students...</p>
            </div>
          ) : users.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">📂</div>
              <h3>No Students Found</h3>
              <p>Use the form on the left to add your first student.</p>
            </div>
          ) : (
            <div className="user-table-wrapper">
              <table className="user-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Email</th>
                    <th>Age</th>
                    <th>Role</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => {
                    const id = user._id || user.id;
                    const isDeleting = deletingId === id;
                    const isEditing =
                      editingUser && (editingUser._id || editingUser.id) === id;
                    const hasValidImage = Boolean(
                      user.imageUrl && !brokenImages[id]
                    );

                    return (
                      <tr
                        key={id}
                        className={`${isDeleting ? "deleting-row" : ""} ${
                          isEditing ? "editing-row" : ""
                        }`}
                      >
                        <td className="user-name">
                          {hasValidImage ? (
                            <img
                              src={user.imageUrl}
                              alt={user.name || "Student profile"}
                              className="avatar-img"
                              title="Click to view profile image"
                              onClick={() =>
                                setPreviewModal({
                                  name: user.name,
                                  imageUrl: user.imageUrl,
                                })
                              }
                              onError={() =>
                                setBrokenImages((prev) => ({
                                  ...prev,
                                  [id]: true,
                                }))
                              }
                            />
                          ) : (
                            <div className="avatar">
                              {user.name ? user.name.charAt(0).toUpperCase() : "S"}
                            </div>
                          )}
                          <span>{user.name}</span>
                        </td>
                        <td className="user-email">{user.email}</td>
                        <td>{user.age}</td>
                        <td>
                          <span className={`role-badge ${user.role}`}>
                            {user.role}
                          </span>
                        </td>
                        <td>
                          <div className="action-buttons">
                            <button
                              className="btn btn-edit btn-sm"
                              onClick={() => handleEditClick(user)}
                              disabled={isDeleting || submitting}
                            >
                              Edit
                            </button>
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDelete(id, user.name)}
                              disabled={isDeleting || submitting}
                            >
                              {isDeleting ? "Deleting..." : "Delete"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {/* Profile Image Lightbox Modal */}
      {previewModal && (
        <div
          className="modal-backdrop"
          onClick={() => setPreviewModal(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{previewModal.name}</h3>
              <button
                className="close-btn"
                onClick={() => setPreviewModal(null)}
                aria-label="Close preview"
              >
                ×
              </button>
            </div>
            <img
              src={previewModal.imageUrl}
              alt={previewModal.name}
              className="modal-image"
            />
          </div>
        </div>
      )}

      <footer className="app-footer">
        <p>
          PulseWorks Student Management System &bull; React + Axios + Express +
          MongoDB + Cloudinary
        </p>
      </footer>
    </div>
  );
}

export default App;
