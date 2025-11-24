// components/ChatPanel.jsx
import React, { memo, useRef, useEffect } from "react";
import { IconButton, TextField } from "@mui/material";
import {
  Send as SendIcon,
  Close as CloseIcon,
  DeleteSweep as DeleteSweepIcon,
  Delete as DeleteIcon,
} from "@mui/icons-material";
import styles from "../styles/ChatPanel.module.css";

const ChatMessage = memo(({ item, isOwnMessage }) => (
  <div
    className={`${styles.messageItem} ${
      isOwnMessage ? styles.myMessage : styles.otherMessage
    } ${item.isPrivate ? styles.privateMessage : ""}`}
  >
    <p className={styles.messageSender}>
      {item.sender}
      {item.isPrivate && ` → ${item.recipient}`}
      {item.isPrivate && <span className={styles.privateLabel}> (Private)</span>}
    </p>
    <p className={styles.messageData}>{item.data}</p>
  </div>
));

ChatMessage.displayName = "ChatMessage";

export default function ChatPanel({
  messages,
  username,
  message,
  setMessage,
  onSendMessage,
  onClose,
  onClearChat,
  showClearConfirm,
  privateMessageTarget,
  onCancelPrivateMessage,
}) {
  const chatDisplayRef = useRef();

  useEffect(() => {
    if (chatDisplayRef.current) {
      chatDisplayRef.current.scrollTop = chatDisplayRef.current.scrollHeight;
    }
  }, [messages]);

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSendMessage();
    }
  };

  return (
    <div className={styles.chatRoom}>
      <div className={styles.chatContainer}>
        <div className={styles.chatHeader}>
          <div>
            <h2>Chat</h2>
            <p className={styles.chatSecurityBadge}>
              🔒 Auto-delete enabled • {messages.length} messages
            </p>
          </div>
          <div className={styles.chatHeaderActions}>
            <IconButton
              onClick={onClearChat}
              size="small"
              className={
                showClearConfirm ? styles.clearChatConfirm : styles.clearChatButton
              }
              title={showClearConfirm ? "Click again to confirm" : "Clear all messages"}
            >
              {showClearConfirm ? <DeleteSweepIcon /> : <DeleteIcon />}
            </IconButton>
            <IconButton onClick={onClose} size="small">
              <CloseIcon />
            </IconButton>
          </div>
        </div>

        {showClearConfirm && (
          <div className={styles.clearConfirmBanner}>
            <p>⚠️ Click delete again to clear all messages</p>
          </div>
        )}

        {privateMessageTarget && (
          <div className={styles.privateMessageBanner}>
            <p>
              🔒 Sending private message to <strong>{privateMessageTarget.name}</strong>
            </p>
            <IconButton
              size="small"
              onClick={onCancelPrivateMessage}
              className={styles.cancelPrivate}
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          </div>
        )}

        <div className={styles.chattingDisplay} ref={chatDisplayRef}>
          {messages.length > 0 ? (
            messages.map((item, index) => (
              <ChatMessage
                key={`${item.timestamp}-${index}`}
                item={item}
                isOwnMessage={item.sender === username}
              />
            ))
          ) : (
            <div className={styles.noMessages}>
              <p>No messages yet</p>
              <p>Start the conversation!</p>
              <p className={styles.securityHint}>
                🔒 All messages will be automatically deleted when you leave
              </p>
            </div>
          )}
        </div>

        <div className={styles.chattingArea}>
          <TextField
            fullWidth
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder={
              privateMessageTarget
                ? `Private message to ${privateMessageTarget.name}...`
                : "Type a message..."
            }
            variant="outlined"
            size="small"
          />
          <IconButton
            onClick={onSendMessage}
            color="primary"
            disabled={!message.trim()}
          >
            <SendIcon />
          </IconButton>
        </div>
      </div>
    </div>
  );
}