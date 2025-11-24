// components/VideoGrid.jsx
import React, { memo } from "react";
import { IconButton } from "@mui/material";
import { PushPin as PushPinIcon, MoreVert as MoreVertIcon } from "@mui/icons-material";
import styles from "../styles/VideoGrid.module.css";

const VideoElement = memo(({ videoRef, stream, muted = false }) => {
  React.useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <video
      ref={videoRef}
      autoPlay
      muted={muted}
      playsInline
      className={styles.video}
    />
  );
});

VideoElement.displayName = "VideoElement";

const LocalVideo = memo(({ 
  videoRef, 
  username, 
  isPinned, 
  onTogglePin, 
  isScreenSharing 
}) => {
  return (
    <div className={`${styles.videoWrapper} ${isPinned ? styles.pinnedVideo : ""}`}>
      <VideoElement videoRef={videoRef} muted={true} />
      <div className={styles.videoLabel}>
        {username} (You) {isScreenSharing && "(Sharing Screen)"}
        {isPinned && " - Pinned"}
      </div>
      <div className={styles.videoControls}>
        <IconButton
          size="small"
          className={`${styles.pinButton} ${isPinned ? styles.pinned : ""}`}
          onClick={onTogglePin}
        >
          <PushPinIcon fontSize="small" />
        </IconButton>
      </div>
    </div>
  );
});

LocalVideo.displayName = "LocalVideo";

const RemoteVideo = memo(({ 
  video, 
  participantName,
  isPinned, 
  onTogglePin,
  onPrivateMessage 
}) => {
  const videoRef = React.useRef(null);

  return (
    <div className={`${styles.videoWrapper} ${isPinned ? styles.pinnedVideo : ""}`}>
      <VideoElement videoRef={videoRef} stream={video.stream} />
      <div className={styles.videoLabel}>
        {participantName || "Participant"}
        {isPinned && " - Pinned"}
      </div>
      <div className={styles.videoControls}>
        <IconButton
          size="small"
          className={styles.menuButton}
          onClick={() => onPrivateMessage(video.socketId, participantName)}
        >
          <MoreVertIcon fontSize="small" />
        </IconButton>
        <IconButton
          size="small"
          className={`${styles.pinButton} ${isPinned ? styles.pinned : ""}`}
          onClick={onTogglePin}
        >
          <PushPinIcon fontSize="small" />
        </IconButton>
      </div>
    </div>
  );
});

RemoteVideo.displayName = "RemoteVideo";

export default function VideoGrid({
  localVideoRef,
  username,
  videos,
  pinnedVideos,
  participantNames,
  isScreenSharing,
  onTogglePin,
  onPrivateMessage,
}) {
  const sortedVideos = React.useMemo(() => {
    return [...videos].sort((a, b) => {
      const aIsPinned = pinnedVideos.includes(a.socketId);
      const bIsPinned = pinnedVideos.includes(b.socketId);
      return bIsPinned - aIsPinned;
    });
  }, [videos, pinnedVideos]);

  return (
    <div className={styles.videoGrid}>
      <LocalVideo
        videoRef={localVideoRef}
        username={username}
        isPinned={pinnedVideos.includes("local")}
        onTogglePin={() => onTogglePin("local")}
        isScreenSharing={isScreenSharing}
      />

      {sortedVideos.map((video) => (
        <RemoteVideo
          key={video.socketId}
          video={video}
          participantName={participantNames[video.socketId]}
          isPinned={pinnedVideos.includes(video.socketId)}
          onTogglePin={() => onTogglePin(video.socketId)}
          onPrivateMessage={onPrivateMessage}
        />
      ))}
    </div>
  );
}