import React, { useState, useEffect, useRef, useCallback } from "react";
import styles from "./ChatWindow.module.css";
import { FaPaperPlane, FaTimes } from "react-icons/fa";
import { socket } from "./services/socketService";
import type { User, Team } from "./types";

interface Message {
  _id: string;
  sender: User;
  recipient?: User; // Make recipient optional for team messages
  team?: Team; // Add team for team messages
  content: string;
  createdAt: string;
  readBy: string[];
  messageType: "direct" | "team"; // Add messageType
}

interface ChatWindowProps {
  recipient?: User; // Make recipient optional
  team?: Team; // Add optional team prop
  currentUser: User;
  onClose: () => void;
}

const ChatWindow: React.FC<ChatWindowProps> = ({
  recipient,
  team,
  currentUser,
  onClose,
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const fetchMessages = useCallback(async () => {
    const token = localStorage.getItem("authToken");
    if (!token) return;

    try {
      let response;
      if (recipient) {
        response = await fetch(
          `http://localhost:3001/api/messages/direct/${recipient.id}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
      } else if (team) {
        response = await fetch(
          `http://localhost:3001/api/messages/team/${team.id}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
      } else {
        console.error("No recipient or team provided for chat.");
        return;
      }

      const data = await response.json();
      if (response.ok) {
        setMessages(data);
      } else {
        console.error("Failed to fetch messages:", data.message);
      }
    } catch (error) {
      console.error("Error fetching messages:", error);
    }
  }, [recipient, team]);

  useEffect(() => {
    fetchMessages();

    socket.on("message:new", (message: Message) => {
      if (message.messageType === "direct" && recipient) {
        if (
          (message.sender.id === currentUser.id &&
            message.recipient?.id === recipient.id) ||
          (message.sender.id === recipient.id &&
            message.recipient?.id === currentUser.id)
        ) {
          setMessages((prevMessages) => [...prevMessages, message]); // Update messages state
        }
      } else if (message.messageType === "team" && team) {
        if (message.team?.id === team.id) {
          setMessages((prevMessages) => [...prevMessages, message]);
        }
      }
    });

    return () => {
      socket.off("message:new");
    };
  }, [fetchMessages, currentUser.id, recipient, team]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newMessage.trim() === "") return;

    const token = localStorage.getItem("authToken");
    if (!token) return;

    const messagePayload: {
      recipientId?: string;
      teamId?: string;
      content: string;
      messageType: "direct" | "team";
    } = {
      content: newMessage,
      messageType: recipient ? "direct" : "team",
    };

    if (recipient) {
      messagePayload.recipientId = recipient.id;
    } else if (team) {
      messagePayload.teamId = team.id;
    } else {
      console.error("Cannot send message: No recipient or team specified.");
      return;
    }

    try {
      const response = await fetch("http://localhost:3001/api/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(messagePayload),
      });

      if (!response.ok) {
        const errorData = await response.json();
        console.error("Failed to send message:", errorData.message);
      } else {
        setNewMessage("");
      }
    } catch (error) {
      console.error("Error sending message:", error);
    }
  };

  const chatTitle = recipient
    ? `Chat with ${recipient.name}`
    : team
    ? `Team Chat: ${team.name}`
    : "Chat";

  return (
    <div className={styles.chatWindow}>
      <div className={styles.chatHeader}>
        <h3>{chatTitle}</h3>
        <button onClick={onClose} className={styles.closeButton}>
          <FaTimes />
        </button>
      </div>
      <div className={styles.chatMessages}>
        {messages.map((msg) => (
          <div
            key={msg._id} // Use a unique key for each message
            className={`${styles.messageItem} ${
              msg.sender.id === currentUser.id ? styles.sent : styles.received
            }`}
          >
            <img
              src={msg.sender.avatarUrl || "/default-avatar.svg"}
              alt={msg.sender.name}
              className={styles.avatar}
            />
            <div className={styles.messageBubble}>
              <div className={styles.messageHeader}>
                <span className={styles.messageSender}>{msg.sender.name}</span>
                <span className={styles.messageTimestamp}>
                  {new Date(msg.createdAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <p className={styles.messageContent}>{msg.content}</p>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>
      <form onSubmit={handleSendMessage} className={styles.chatInputForm}>
        <input
          type="text"
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          placeholder="Type a message..."
          className={styles.chatInput}
        />
        <button type="submit" className={styles.sendButton}>
          <FaPaperPlane />
        </button>
      </form>
    </div>
  );
};

export default ChatWindow;
