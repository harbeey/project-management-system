import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import styles from "./AcceptInvite.module.css";
import { FaSpinner, FaCheckCircle, FaTimesCircle } from "react-icons/fa";

const AcceptInvite: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    "loading"
  );
  const [message, setMessage] = useState("Accepting your invitation...");

  useEffect(() => {
    const accept = async () => {
      const authToken = sessionStorage.getItem("authToken");
      if (!authToken) {
        // If user is not logged in, redirect them to login, but save the invite token
        navigate(`/login?inviteToken=${token}`);
        return;
      }

      try {
        const response = await fetch(
          "http://localhost:3001/api/invitations/accept",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({ token }),
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Failed to accept invitation.");
        }

        setStatus("success");
        setMessage(data.message);

        // Redirect based on invite type
        if (data.inviteType === "connection") {
          setTimeout(() => navigate(`/profile/${data.userId}`), 2000); // Assuming a profile page for connections
        } else if (data.inviteType === "workspace") {
          setTimeout(() => navigate(`/workspace/${data.teamId}`), 2000); // Assuming a workspace page
        } else {
          // Fallback or error for unknown invite types
          setTimeout(() => navigate("/home"), 2000);
        }
      } catch (err) {
        let errorMessage = "An unexpected error occurred.";
        if (err instanceof Error) {
          errorMessage = err.message;
        }
        setStatus("error");
        setMessage(errorMessage);
      }
    };

    accept();
  }, [token, navigate]);

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        {status === "loading" && <FaSpinner className={styles.spinner} />}
        {status === "success" && (
          <FaCheckCircle className={styles.successIcon} />
        )}
        {status === "error" && <FaTimesCircle className={styles.errorIcon} />}
        <h1 className={styles.message}>{message}</h1>
        {status === "success" && <p>Redirecting you...</p>}
        {status === "error" && (
          <button
            onClick={() => navigate("/home")}
            className={styles.homeButton}
          >
            Go to Home
          </button>
        )}
      </div>
    </div>
  );
};

export default AcceptInvite;
