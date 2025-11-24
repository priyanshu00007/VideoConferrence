// components/LobbyScreen.jsx
import React from "react";
import { TextField, Button, Avatar } from "@mui/material";
import styles from "../styles/LobbyScreen.module.css";

export default function LobbyScreen({
  username,
  setUsername,
  onConnect,
  isConnecting,
  videoAvailable,
  audioAvailable,
  localVideoRef,
}) {
  const handleKeyPress = (e) => {
    if (e.key === "Enter" && username.trim()) {
      onConnect();
    }
  };

  return (
    <div className={styles.lobbyContainer}>
      <div className={styles.lobbyCard}>
        <h1 className={styles.lobbyTitle}> Video Conference</h1>
        <p className={styles.lobbySubtitle}>Enter your name to get started</p>

        <div className={styles.previewContainer}>
          <video
            ref={localVideoRef}
            autoPlay
            muted
            className={styles.previewVideo}
          />
          <div className={styles.previewOverlay}>
            <Avatar className={styles.previewAvatar}>
              {username.charAt(0).toUpperCase() || "?"}
            </Avatar>
          </div>
        </div>

        <TextField
          fullWidth
          id="username-input"
          label="Your Name"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          variant="outlined"
          className={styles.usernameInput}
          onKeyPress={handleKeyPress}
          autoFocus
        />

        <Button
          fullWidth
          variant="contained"
          onClick={onConnect}
          disabled={!username.trim() || isConnecting}
          className={styles.joinButton}
          size="large"
        >
          {isConnecting ? "Joining..." : "Join Meeting"}
        </Button>

        <div className={styles.permissionInfo}>
          <p>Camera: {videoAvailable ? "✓ Available" : "✗ Not available"}</p>
          <p>Microphone: {audioAvailable ? "✓ Available" : "✗ Not available"}</p>
          <p className={styles.securityNote}>
            🔒 Chat messages are private and automatically deleted when the meeting ends
          </p>
        </div>
      </div>
    </div>
  );
}