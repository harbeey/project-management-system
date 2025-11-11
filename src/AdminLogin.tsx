// src/AdminLogin.tsx
import React, { useState, useEffect } from "react";
import styles from "./Login.module.css"; // Reusing the same styles for now
import emailjs from "@emailjs/browser";
import * as authService from "./services/authService";
import { emailjsConfig } from "./emailjs-config";
import logo from "./assets/stride_logo.png";
import {
  FaExclamationTriangle,
  FaEye,
  FaEyeSlash,
  FaSpinner,
} from "react-icons/fa";

const AdminLogin: React.FC<{ onSuccess: () => void }> = ({ onSuccess }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);

  const [showPassword, setShowPassword] = useState(false);

  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalAnimation, setModalAnimation] = useState(false);

  const validateEmail = (email: string) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  };

  // Keyboard support for modals
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowForgotPassword(false);
      }
    };

    if (showForgotPassword) {
      document.addEventListener("keydown", handleEscape);
    }

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [showForgotPassword]);

  // Automatically show forgot password modal after 3 failed attempts
  useEffect(() => {
    if (failedAttempts >= 3) {
      setShowForgotPassword(true);
    }
  }, [failedAttempts]);

  // Modal animations
  useEffect(() => {
    if (showForgotPassword) {
      setModalAnimation(true);
    }
  }, [showForgotPassword]);

  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault();
    setEmailError("");

    if (!validateEmail(resetEmail)) {
      setEmailError("Please enter a valid email address");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(
        "http://localhost:3001/api/auth/forgot-password",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: resetEmail }),
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to send reset email.");
      }

      setInfo(data.message);
      setResetSent(true);
    } catch (err: unknown) {
      // Even on error, we might want to show a generic message for security.
      setResetSent(true);
    } finally {
      setIsSubmitting(false);
    }
  }

  // Handle login
  async function submitLogin() {
    try {
      // Always attempt to log in as admin
      const data = await authService.loginUser({
        email,
        password,
        userType: "admin",
      });

      if (!data.token) {
        const newAttempts = failedAttempts + 1;
        setFailedAttempts(newAttempts);
        throw new Error("Login failed, please check credentials.");
      }

      // Send login notification email using EmailJS
      try {
        await emailjs.send(
          emailjsConfig.serviceId,
          emailjsConfig.templates.passwordReset, // This is the "login notif" template
          {
            to_name: data.user.name || email.split("@")[0],
            to_email: email,
          },
          emailjsConfig.publicKey
        );
        console.log("Login notification email sent successfully!");
      } catch (emailError) {
        console.error("Failed to send login email:", emailError);
      }

      localStorage.setItem("authToken", data.token);
      setFailedAttempts(0);
      onSuccess();
    } catch (err: unknown) {
      console.error("Login error:", err); // Explicitly log the error
      setError(
        (err instanceof Error ? err.message : String(err)) ||
          "An unexpected error occurred. Please try again."
      );
    }
  }

  // Form submission handler
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      await submitLogin();
    } catch (err: unknown) {
      setError(
        (err instanceof Error ? err.message : String(err)) ||
          "An unexpected error occurred. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  // Reset form when modal closes
  useEffect(() => {
    if (!showForgotPassword) {
      setResetEmail("");
      setError(null);
      setInfo(null);
      setEmailError("");
      setResetSent(false);
    }
  }, [showForgotPassword]);

  return (
    <div className={styles.loginContainer}>
      <div className={styles.loginBox}>
        {/* Left Panel - Admin Login Form */}
        <div className={styles.loginPanel}>
          <div className={styles.formWrapper}>
            <form onSubmit={onSubmit}>
              <h1 className={styles.title}>Admin Log In</h1>
              <p className={styles.subtitle}>Log in to your admin account</p>
              <label htmlFor="login-email" className={styles.formLabel}>
                Email
              </label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={styles.formInput}
                placeholder="Enter your email"
                autoComplete="email"
                aria-invalid={!!error}
                aria-describedby={error ? "login-error" : undefined}
                required
              />
              <div className={styles.passwordWrapper}>
                <label htmlFor="login-password" className={styles.formLabel}>
                  Password
                </label>
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={styles.formInput}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  aria-invalid={!!error}
                  aria-describedby={error ? "login-error" : undefined}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className={styles.showPasswordToggle}
                >
                  {showPassword ? (
                    <>
                      <FaEyeSlash /> Hide
                    </>
                  ) : (
                    <>
                      <FaEye /> Show
                    </>
                  )}
                </button>
              </div>
              {failedAttempts >= 3 && (
                <div className={styles.warningMessage}>
                  <FaExclamationTriangle /> Too many failed attempts. Please use
                  the forgot password option.
                </div>
              )}
              <div className={styles.formActions}>
                <div>
                  <button
                    type="button"
                    onClick={() => setShowForgotPassword(true)}
                    className={styles.forgotPasswordLink}
                  >
                    Forgot Password?
                  </button>
                </div>
              </div>
              {error && (
                <div id="login-error" className={styles.errorMessage}>
                  {error}
                </div>
              )}
              {info && <div className={styles.infoMessage}>{info}</div>}
              <button
                disabled={loading}
                type="submit"
                className={styles.button}
              >
                {loading ? <FaSpinner className={styles.spinner} /> : "Log In"}
              </button>
            </form>
          </div>
        </div>

        {/* Right Panel - Info Section */}
        <div className={styles.infoPanel}>
          <div className={styles.infoContent}>
            <img src={logo} alt="Stride Logo" className={styles.brandLogo} />
            <h1 className={styles.brandTitle}>Stride</h1>
            <div className={styles.brandAccent}></div>
            <p className={styles.brandDescription}>
              Welcome back! Log in to access your personalized dashboard where
              real-time data and tasks are just a click away.
            </p>

            <h3 className={styles.trustedCompaniesTitle}>
              Our Trusted Companies:
            </h3>
            <div className={styles.trustedCompaniesContainer}>
              <div className={styles.companyInfo}>
                <div className={styles.companyLogo}>S</div>
                <div>
                  <div className={styles.companyName}>MAKERSPACE</div>
                  <div className={styles.companySubtitle}>INNOVHUB</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* Forgot Password Modal */}
      {showForgotPassword && (
        <div className={styles.modalOverlay}>
          <div
            className={`${styles.modalContent} ${
              modalAnimation ? styles.show : ""
            }`}
          >
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Reset Password</h2>
              <p className={styles.modalDescription}>
                Enter your email and we'll send you a link to reset your
                password.
              </p>
            </div>
            <div className={styles.modalBody}>
              {resetSent ? (
                <div className={styles.resetConfirmation}>
                  <h3 className={styles.confirmationTitle}>Check your email</h3>
                  <p>
                    If an account exists for <strong>{resetEmail}</strong>, you
                    will receive an email with instructions on how to reset your
                    password.
                  </p>
                  <button
                    onClick={() => setShowForgotPassword(false)}
                    className={styles.button}
                  >
                    Close
                  </button>
                </div>
              ) : (
                <form onSubmit={handleForgotPassword}>
                  <div className={styles.modalFormGroup}>
                    <label htmlFor="reset-email" className={styles.formLabel}>
                      Email Address
                    </label>
                    <input
                      id="reset-email"
                      type="email"
                      value={resetEmail}
                      onChange={(e) => {
                        setResetEmail(e.target.value);
                        setEmailError("");
                      }}
                      className={styles.formInput}
                      placeholder="Enter your email"
                      autoComplete="email"
                      aria-invalid={!!emailError}
                      aria-describedby={
                        emailError ? "reset-email-error" : undefined
                      }
                      required
                    />
                    {emailError && (
                      <div
                        id="reset-email-error"
                        className={styles.errorMessage}
                      >
                        {emailError}
                      </div>
                    )}
                  </div>
                  {(error || info) && (
                    <div
                      className={`${styles.messageBox} ${
                        error ? styles.error : styles.success
                      }`}
                    >
                      {error || info}
                    </div>
                  )}
                  <div className={styles.modalFooter}>
                    <div className={styles.modalButtonGroup}>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className={styles.button} // This was 'button'
                      >
                        {isSubmitting ? "Sending..." : "Send Reset Link"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowForgotPassword(false);
                          setError(null);
                          setInfo(null);
                          setEmailError("");
                          setResetSent(false);
                        }}
                        className={`${styles.button} ${styles.secondary}`}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminLogin;
