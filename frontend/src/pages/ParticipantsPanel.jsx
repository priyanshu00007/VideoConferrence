// components/ParticipantsPanel.jsx
import React from "react";
import { 
  Drawer, 
  List, 
  ListItem, 
  ListItemAvatar, 
  ListItemText, 
  Avatar, 
  IconButton,
  Typography 
} from "@mui/material";
import { Close as CloseIcon, Chat as ChatIcon } from "@mui/icons-material";
import styles from "../styles/ParticipantsPanel.module.css";

export default function ParticipantsPanel({
  open,
  onClose,
  participants,
  currentUsername,
  currentSocketId,
  onPrivateMessage,
}) {
  return (
    <Drawer anchor="right" open={open} onClose={onClose}>
      <div className={styles.participantsList}>
        <div className={styles.participantsHeader}>
          <Typography variant="h6">
            Participants ({Object.keys(participants).length + 1})
          </Typography>
          <IconButton onClick={onClose} size="small">
            <CloseIcon />
          </IconButton>
        </div>

        <List className={styles.participantsListContainer}>
          {/* Current User */}
          <ListItem className={styles.participantItem}>
            <ListItemAvatar>
              <Avatar className={styles.selfAvatar}>
                {currentUsername.charAt(0).toUpperCase()}
              </Avatar>
            </ListItemAvatar>
            <ListItemText
              primary={
                <span className={styles.participantName}>
                  {currentUsername} <span className={styles.youBadge}>(You)</span>
                </span>
              }
            />
          </ListItem>

          {/* Other Participants */}
          {Object.entries(participants).map(([socketId, name]) => {
            if (socketId === currentSocketId) return null;
            
            return (
              <ListItem
                key={socketId}
                className={styles.participantItem}
                secondaryAction={
                  <IconButton
                    edge="end"
                    onClick={() => onPrivateMessage(socketId, name)}
                    className={styles.messageButton}
                    size="small"
                  >
                    <ChatIcon fontSize="small" />
                  </IconButton>
                }
              >
                <ListItemAvatar>
                  <Avatar className={styles.participantAvatar}>
                    {name ? name.charAt(0).toUpperCase() : "?"}
                  </Avatar>
                </ListItemAvatar>
                <ListItemText
                  primary={<span className={styles.participantName}>{name || "Participant"}</span>}
                />
              </ListItem>
            );
          })}
        </List>
      </div>
    </Drawer>
  );
}