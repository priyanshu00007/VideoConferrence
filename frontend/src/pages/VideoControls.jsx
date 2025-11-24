// components/VideoControls.jsx
import React from "react";
import { IconButton, Badge } from "@mui/material";
import {
  Videocam as VideocamIcon,
  VideocamOff as VideocamOffIcon,
  CallEnd as CallEndIcon,
  Mic as MicIcon,
  MicOff as MicOffIcon,
  ScreenShare as ScreenShareIcon,
  StopScreenShare as StopScreenShareIcon,
  Chat as ChatIcon,
} from "@mui/icons-material";
import styles from "../styles/VideoControls.module.css";

export default function VideoControls({
  video,
  audio,
  screen,
  screenAvailable,
  newMessages,
  onToggleVideo,
  onToggleAudio,
  onToggleScreen,
  onToggleChat,
  onEndCall,
}) {
  return (
    <div className={styles.controlsContainer}>
      <div className={styles.buttonContainers}>
        <IconButton
          onClick={onToggleVideo}
          className={`${styles.controlButton} ${!video ? styles.buttonOff : ""}`}
          title={video ? "Turn off camera" : "Turn on camera"}
        >
          {video ? <VideocamIcon /> : <VideocamOffIcon />}
        </IconButton>

        <IconButton
          onClick={onToggleAudio}
          className={`${styles.controlButton} ${!audio ? styles.buttonOff : ""}`}
          title={audio ? "Mute microphone" : "Unmute microphone"}
        >
          {audio ? <MicIcon /> : <MicOffIcon />}
        </IconButton>

        {screenAvailable && (
          <IconButton
            onClick={onToggleScreen}
            className={`${styles.controlButton} ${screen ? styles.buttonActive : ""}`}
            title={screen ? "Stop sharing screen" : "Share screen"}
          >
            {screen ? <StopScreenShareIcon /> : <ScreenShareIcon />}
          </IconButton>
        )}

        <IconButton onClick={onEndCall} className={styles.endCallButton} title="Leave meeting">
          <CallEndIcon />
        </IconButton>

        <Badge badgeContent={newMessages} color="error">
          <IconButton onClick={onToggleChat} className={styles.controlButton} title="Toggle chat">
            <ChatIcon />
          </IconButton>
        </Badge>
      </div>
    </div>
  );
}