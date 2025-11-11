import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import styles from "./Login.module.css"; // Reusing login styles
import { FaSpinner, FaCheckCircle } from "react-icons/fa";

const ResetPassword = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [status, setStatus] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle");
  const [message, setMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setStatus("error");
      setMessage("Passwords do not match.");
      return;
    }
    if (password.length < 6) {
      setStatus("error");
      setMessage("Password must be at least 6 characters long.");
      return;
    }

    setStatus("loading");
    setMessage("Resetting your password...");

    try {
      const response = await fetch(
        `http://localhost:3001/api/auth/reset-password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, newPassword: password }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to reset password.");
      }

      setStatus("success");
      setMessage(data.message);
      setTimeout(() => navigate("/login"), 3000);
    } catch (err) {
      let errorMessage = "An unexpected error occurred.";
      if (err instanceof Error) {
        errorMessage = err.message;
      }
      setStatus("error");
      setMessage(errorMessage);
    }
  };

  return (
    <div className={styles.loginContainer}>
      <div className={styles.loginBox} style={{ maxWidth: "500px" }}>
        <div className={styles.loginPanel}>
          <h1 className={styles.title}>Reset Your Password</h1>
          {status === "idle" || status === "loading" || status === "error" ? (
            <form onSubmit={handleSubmit}>
              <p className={styles.subtitle}>Enter your new password below.</p>
              <label htmlFor="password" className={styles.formLabel}>
                New Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={styles.formInput}
                required
              />
              <label htmlFor="confirm-password" className={styles.formLabel}>
                Confirm New Password
              </label>
              <input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={styles.formInput}
                required
              />
              {status === "error" && (
                <div className={styles.errorMessage}>{message}</div>
              )}
              <button
                type="submit"
                className={styles.button}
                disabled={status === "loading"}
              >
                {status === "loading" ? (
                  <FaSpinner className={styles.spinner} />
                ) : (
                  "Reset Password"
                )}
              </button>
            </form>
          ) : (
            <div className={styles.resetConfirmation}>
              {status === "success" && (
                <FaCheckCircle className={styles.successIcon} />
              )}
              <h3 className={styles.confirmationTitle}>{message}</h3>
              <p>You will be redirected to the login page shortly.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;
