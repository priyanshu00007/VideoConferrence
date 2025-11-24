// working properly 
import React, { useEffect, useRef, useState, useCallback, memo } from "react";
import { useNavigate } from "react-router-dom";
import io from "socket.io-client";
import { Badge, IconButton, TextField, Button, Avatar, Tooltip } from "@mui/material";
import {
  Videocam as VideocamIcon,
  VideocamOff as VideocamOffIcon,
  CallEnd as CallEndIcon,
  Mic as MicIcon,
  MicOff as MicOffIcon,
  ScreenShare as ScreenShareIcon,
  StopScreenShare as StopScreenShareIcon,
  Chat as ChatIcon,
  Send as SendIcon,
  Close as CloseIcon,
  PushPin as PushPinIcon,
  DeleteSweep as DeleteSweepIcon,
  Delete as DeleteIcon,
} from "@mui/icons-material";
import styles from "../styles/videoComponent.module.css";
import server from "../environment";

const server_url = server;
let connections = {};

const peerConfigConnections = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

// Generate unique meeting ID from URL
const getMeetingId = () => {
  return window.location.href;
};

// LocalStorage key for current meeting
const getStorageKey = () => {
  return `meeting_chat_${btoa(getMeetingId())}`;
};

// Clear all meeting-related data from localStorage
const clearMeetingStorage = () => {
  const currentKey = getStorageKey();
  
  localStorage.removeItem(currentKey);
  
  const allKeys = Object.keys(localStorage);
  allKeys.forEach(key => {
    if (key.startsWith('meeting_chat_')) {
      try {
        const data = JSON.parse(localStorage.getItem(key));
        const timestamp = data?.timestamp || 0;
        const hoursPassed = (Date.now() - timestamp) / (1000 * 60 * 60);
        
        if (hoursPassed > 24) {
          localStorage.removeItem(key);
          console.log(`Cleaned up old meeting data: ${key}`);
        }
      } catch (e) {
        localStorage.removeItem(key);
      }
    }
  });
  
  console.log('Meeting storage cleared');
};

// Save messages to localStorage
const saveChatToStorage = (messages) => {
  const storageKey = getStorageKey();
  const data = {
    messages,
    timestamp: Date.now(),
    meetingId: getMeetingId()
  };
  
  try {
    localStorage.setItem(storageKey, JSON.stringify(data));
  } catch (e) {
    console.error('Failed to save chat to localStorage:', e);
    if (e.name === 'QuotaExceededError') {
      clearMeetingStorage();
      try {
        localStorage.setItem(storageKey, JSON.stringify(data));
      } catch (retryError) {
        console.error('Still failed after cleanup:', retryError);
      }
    }
  }
};

// Load messages from localStorage
const loadChatFromStorage = () => {
  const storageKey = getStorageKey();
  
  try {
    const data = localStorage.getItem(storageKey);
    if (data) {
      const parsed = JSON.parse(data);
      return parsed.messages || [];
    }
  } catch (e) {
    console.error('Failed to load chat from localStorage:', e);
  }
  
  return [];
};

// Memoized Video Component
const VideoElement = memo(({ 
  videoRef, 
  stream, 
  muted = false, 
  isLocal = false,
  socketId,
  onDoubleClick
}) => {
  useEffect(() => {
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
      className={isLocal ? styles.localVideo : styles.remoteVideo}
      onDoubleClick={onDoubleClick}
    />
  );
});

VideoElement.displayName = 'VideoElement';

// Memoized Remote Video Wrapper
const RemoteVideoWrapper = memo(({ 
  video, 
  isPinned, 
  onTogglePin, 
  onDoubleClick 
}) => {
  const videoRef = useRef(null);

  return (
    <div
      className={`${styles.remoteVideoWrapper} ${
        isPinned ? styles.pinnedVideo : ""
      }`}
    >
      <VideoElement
        videoRef={videoRef}
        stream={video.stream}
        socketId={video.socketId}
        onDoubleClick={onDoubleClick}
      />
      <div className={styles.videoLabel}>
        Participant
        {isPinned && " - Pinned"}
      </div>
      <div className={styles.videoControls}>
        <IconButton
          size="small"
          className={`${styles.pinButton} ${
            isPinned ? styles.pinned : ""
          }`}
          onClick={onTogglePin}
        >
          <PushPinIcon fontSize="small" />
        </IconButton>
      </div>
    </div>
  );
}, (prevProps, nextProps) => {
  return (
    prevProps.video.socketId === nextProps.video.socketId &&
    prevProps.video.stream === nextProps.video.stream &&
    prevProps.isPinned === nextProps.isPinned
  );
});

RemoteVideoWrapper.displayName = 'RemoteVideoWrapper';

// Memoized Chat Message Component
const ChatMessage = memo(({ item, isOwnMessage }) => (
  <div
    className={`${styles.messageItem} ${
      isOwnMessage ? styles.myMessage : styles.otherMessage
    }`}
  >
    <p className={styles.messageSender}>{item.sender}</p>
    <p className={styles.messageData}>{item.data}</p>
  </div>
));

ChatMessage.displayName = 'ChatMessage';

export default function VideoMeetComponent() {
  const socketRef = useRef();
  const socketIdRef = useRef();
  const localVideoref = useRef();
  const chatDisplayRef = useRef();
  const isCleanedUp = useRef(false);

  const [videoAvailable, setVideoAvailable] = useState(true);
  const [audioAvailable, setAudioAvailable] = useState(true);
  const [video, setVideo] = useState(false);
  const [audio, setAudio] = useState(false);
  const [screen, setScreen] = useState(false);
  const [showModal, setModal] = useState(false);
  const [screenAvailable, setScreenAvailable] = useState(false);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [newMessages, setNewMessages] = useState(0);
  const [askForUsername, setAskForUsername] = useState(true);
  const [username, setUsername] = useState("");
  const videoRef = useRef([]);
  const [videos, setVideos] = useState([]);
  const [isConnecting, setIsConnecting] = useState(false);
  
  const [pinnedVideos, setPinnedVideos] = useState([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenVideo, setFullscreenVideo] = useState(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const routeTo = useNavigate();

  useEffect(() => {
    checkPermissions();
    
    console.log('Initializing new meeting...');
    clearMeetingStorage();
    
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
      if (!document.fullscreenElement) {
        setFullscreenVideo(null);
      }
    };

    const handleBeforeUnload = () => {
      if (!isCleanedUp.current) {
        cleanupMeeting();
        isCleanedUp.current = true;
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        saveChatToStorage(messages);
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    document.addEventListener("mozfullscreenchange", handleFullscreenChange);
    document.addEventListener("MSFullscreenChange", handleFullscreenChange);
    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
      document.removeEventListener("mozfullscreenchange", handleFullscreenChange);
      document.removeEventListener("MSFullscreenChange", handleFullscreenChange);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      
      if (!isCleanedUp.current) {
        cleanupMeeting();
        isCleanedUp.current = true;
      }
    };
  }, []);

  useEffect(() => {
    if (messages.length > 0) {
      saveChatToStorage(messages);
    }
  }, [messages]);

  useEffect(() => {
    if (chatDisplayRef.current) {
      chatDisplayRef.current.scrollTop = chatDisplayRef.current.scrollHeight;
    }
  }, [messages]);

  const checkPermissions = async () => {
    try {
      try {
        await navigator.mediaDevices.getUserMedia({ video: true });
        setVideoAvailable(true);
      } catch (e) {
        console.log("Video permission denied");
        setVideoAvailable(false);
      }

      try {
        await navigator.mediaDevices.getUserMedia({ audio: true });
        setAudioAvailable(true);
      } catch (e) {
        console.log("Audio permission denied");
        setAudioAvailable(false);
      }

      if (navigator.mediaDevices.getDisplayMedia) {
        setScreenAvailable(true);
      }
    } catch (error) {
      console.log("Error checking permissions:", error);
    }
  };

  const getMedia = () => {
    setVideo(false);
    setAudio(false);
    connectToSocketServer();
  };

  const getUserMedia = async () => {
    if (video || audio) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: video && videoAvailable,
          audio: audio && audioAvailable,
        });
        
        if (window.localStream) {
          window.localStream.getTracks().forEach((track) => track.stop());
        }

        window.localStream = stream;
        if (localVideoref.current) {
          localVideoref.current.srcObject = stream;
        }

        updatePeerConnections(stream);
      } catch (e) {
        console.log("Error getting user media:", e);
      }
    } else {
      if (window.localStream) {
        window.localStream.getTracks().forEach((track) => track.stop());
      }
      
      const blackStream = createBlackSilenceStream();
      window.localStream = blackStream;
      if (localVideoref.current) {
        localVideoref.current.srcObject = blackStream;
      }
      
      updatePeerConnections(blackStream);
    }
  };

  const getDisplayMedia = async () => {
    if (screen) {
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true,
        });

        if (window.localStream) {
          window.localStream.getTracks().forEach((track) => track.stop());
        }

        window.localStream = stream;
        if (localVideoref.current) {
          localVideoref.current.srcObject = stream;
        }

        stream.getVideoTracks()[0].onended = () => {
          setScreen(false);
          getUserMedia();
        };

        updatePeerConnections(stream);
      } catch (e) {
        console.log("Error getting display media:", e);
        setScreen(false);
      }
    }
  };

  const updatePeerConnections = (stream) => {
    for (let id in connections) {
      if (id === socketIdRef.current) continue;

      const senders = connections[id].getSenders();
      senders.forEach((sender) => connections[id].removeTrack(sender));

      stream.getTracks().forEach((track) => {
        connections[id].addTrack(track, stream);
      });

      connections[id]
        .createOffer()
        .then((description) => {
          return connections[id].setLocalDescription(description);
        })
        .then(() => {
          socketRef.current.emit(
            "signal",
            id,
            JSON.stringify({ sdp: connections[id].localDescription })
          );
        })
        .catch((e) => console.log(e));
    }
  };

  const createBlackSilenceStream = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 480;
    const ctx = canvas.getContext("2d");
    ctx.fillRect(0, 0, 640, 480);
    
    const audioContext = new AudioContext();
    const oscillator = audioContext.createOscillator();
    const dst = oscillator.connect(audioContext.createMediaStreamDestination());
    oscillator.start();
    
    const videoTrack = canvas.captureStream().getVideoTracks()[0];
    const audioTrack = dst.stream.getAudioTracks()[0];
    
    videoTrack.enabled = false;
    audioTrack.enabled = false;
    
    return new MediaStream([videoTrack, audioTrack]);
  };

  const connectToSocketServer = () => {
    socketRef.current = io.connect(server_url, { secure: false });

    socketRef.current.on("signal", gotMessageFromServer);

    socketRef.current.on("connect", () => {
      socketRef.current.emit("join-call", window.location.href);
      socketIdRef.current = socketRef.current.id;

      const savedMessages = loadChatFromStorage();
      if (savedMessages.length > 0) {
        setMessages(savedMessages);
        console.log(`Restored ${savedMessages.length} messages from localStorage`);
      }

      socketRef.current.on('chat-history', (history) => {
        const mergedMessages = [...savedMessages, ...history];
        const uniqueMessages = mergedMessages.filter((msg, index, self) =>
          index === self.findIndex((m) => 
            m.data === msg.data && m.sender === msg.sender && m.timestamp === msg.timestamp
          )
        );
        setMessages(uniqueMessages);
        console.log(`Loaded chat history: ${uniqueMessages.length} messages`);
      });

      socketRef.current.on("chat-message", addMessage);

      socketRef.current.on("user-left", (id) => {
        setVideos((videos) => videos.filter((video) => video.socketId !== id));
        setPinnedVideos((pinned) => pinned.filter((pinnedId) => pinnedId !== id));
        if (connections[id]) {
          connections[id].close();
          delete connections[id];
        }
      });

      socketRef.current.on("user-joined", (id, clients) => {
        clients.forEach((socketListId) => {
          connections[socketListId] = new RTCPeerConnection(peerConfigConnections);

          connections[socketListId].onicecandidate = function (event) {
            if (event.candidate != null) {
              socketRef.current.emit(
                "signal",
                socketListId,
                JSON.stringify({ candidate: event.candidate })
              );
            }
          };

          connections[socketListId].ontrack = (event) => {
            const [stream] = event.streams;
            
            setVideos((prevVideos) => {
              const existingIndex = prevVideos.findIndex(
                (v) => v.socketId === socketListId
              );

              if (existingIndex !== -1) {
                const updated = [...prevVideos];
                updated[existingIndex] = {
                  ...updated[existingIndex],
                  stream: stream,
                };
                videoRef.current = updated;
                return updated;
              } else {
                const newVideo = {
                  socketId: socketListId,
                  stream: stream,
                };
                const updated = [...prevVideos, newVideo];
                videoRef.current = updated;
                return updated;
              }
            });
          };

          if (window.localStream) {
            window.localStream.getTracks().forEach((track) => {
              connections[socketListId].addTrack(track, window.localStream);
            });
          } else {
            const blackStream = createBlackSilenceStream();
            window.localStream = blackStream;
            blackStream.getTracks().forEach((track) => {
              connections[socketListId].addTrack(track, window.localStream);
            });
          }
        });

        if (id === socketIdRef.current) {
          for (let id2 in connections) {
            if (id2 === socketIdRef.current) continue;

            connections[id2]
              .createOffer()
              .then((description) => {
                return connections[id2].setLocalDescription(description);
              })
              .then(() => {
                socketRef.current.emit(
                  "signal",
                  id2,
                  JSON.stringify({ sdp: connections[id2].localDescription })
                );
              })
              .catch((e) => console.log(e));
          }
        }
      });
    });
  };

  const gotMessageFromServer = (fromId, message) => {
    const signal = JSON.parse(message);

    if (fromId !== socketIdRef.current) {
      if (signal.sdp) {
        connections[fromId]
          .setRemoteDescription(new RTCSessionDescription(signal.sdp))
          .then(() => {
            if (signal.sdp.type === "offer") {
              connections[fromId]
                .createAnswer()
                .then((description) => {
                  return connections[fromId].setLocalDescription(description);
                })
                .then(() => {
                  socketRef.current.emit(
                    "signal",
                    fromId,
                    JSON.stringify({
                      sdp: connections[fromId].localDescription,
                    })
                  );
                })
                .catch((e) => console.log(e));
            }
          })
          .catch((e) => console.log(e));
      }

      if (signal.candidate) {
        connections[fromId]
          .addIceCandidate(new RTCIceCandidate(signal.candidate))
          .catch((e) => console.log('Error adding ICE candidate:', e));
      }
    }
  };

  // NEW: Clear chat handler
  const handleClearChat = useCallback(() => {
    if (showClearConfirm) {
      // Clear messages from state
      setMessages([]);
      
      // Clear from localStorage
      clearMeetingStorage();
      
      // Notify server to clear chat for all participants (optional)
      if (socketRef.current) {
        socketRef.current.emit('clear-chat-for-all');
      }
      
      console.log('Chat cleared successfully');
      setShowClearConfirm(false);
    } else {
      setShowClearConfirm(true);
      // Auto-hide confirmation after 3 seconds
      setTimeout(() => setShowClearConfirm(false), 3000);
    }
  }, [showClearConfirm]);

  const handleVideoDoubleClick = useCallback((socketId, videoElement) => {
    if (!document.fullscreenElement) {
      enterFullscreen(socketId, videoElement);
    } else {
      exitFullscreen();
    }
  }, []);

  const enterFullscreen = useCallback((socketId, element) => {
    const container = element.parentElement;
    
    if (container.requestFullscreen) {
      container.requestFullscreen();
    } else if (container.webkitRequestFullscreen) {
      container.webkitRequestFullscreen();
    } else if (container.mozRequestFullScreen) {
      container.mozRequestFullScreen();
    } else if (container.msRequestFullscreen) {
      container.msRequestFullscreen();
    }
    
    setFullscreenVideo(socketId);
  }, []);

  const exitFullscreen = useCallback(() => {
    if (document.exitFullscreen) {
      document.exitFullscreen();
    } else if (document.webkitExitFullscreen) {
      document.webkitExitFullscreen();
    } else if (document.mozCancelFullScreen) {
      document.mozCancelFullScreen();
    } else if (document.msExitFullscreen) {
      document.msExitFullscreen();
    }
    
    setFullscreenVideo(null);
  }, []);

  const togglePin = useCallback((socketId) => {
    setPinnedVideos((prevPinned) => {
      if (prevPinned.includes(socketId)) {
        return prevPinned.filter((id) => id !== socketId);
      } else {
        return [...prevPinned, socketId];
      }
    });
  }, []);

  const handleVideo = useCallback(() => {
    setVideo((prev) => !prev);
  }, []);

  const handleAudio = useCallback(() => {
    setAudio((prev) => !prev);
  }, []);

  const handleScreen = useCallback(() => {
    setScreen((prev) => {
      if (!prev) {
        setVideo(false);
        setAudio(false);
      }
      return !prev;
    });
  }, []);

  useEffect(() => {
    if (!askForUsername && socketRef.current) {
      getUserMedia();
    }
  }, [video, audio]);

  useEffect(() => {
    if (screen) {
      getDisplayMedia();
    } else if (!askForUsername) {
      getUserMedia();
    }
  }, [screen]);

  const cleanupMeeting = useCallback(() => {
    setMessages([]);
    clearMeetingStorage();
    
    if (socketRef.current) {
      socketRef.current.emit('leave-meeting');
    }
    
    console.log("Complete cleanup: State and localStorage cleared");
  }, []);

  const handleEndCall = useCallback(() => {
    try {
      if (window.localStream) {
        window.localStream.getTracks().forEach((track) => track.stop());
      }
      
      for (let id in connections) {
        connections[id].close();
      }
      
      if (!isCleanedUp.current) {
        cleanupMeeting();
        isCleanedUp.current = true;
      }
      
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    } catch (e) {
      console.log(e);
    }
    routeTo("/home");
  }, [routeTo, cleanupMeeting]);

  const addMessage = useCallback((data, sender, socketIdSender) => {
    const newMessage = {
      sender: sender,
      data: data,
      socketId: socketIdSender,
      timestamp: Date.now()
    };
    
    setMessages((prevMessages) => [...prevMessages, newMessage]);
    
    if (socketIdSender !== socketIdRef.current) {
      setNewMessages((prev) => prev + 1);
    }
  }, []);

  const sendMessage = useCallback(() => {
    if (message.trim() && socketRef.current) {
      socketRef.current.emit("chat-message", message, username);
      setMessage("");
    }
  }, [message, username]);

  const handleKeyPress = useCallback((e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }, [sendMessage]);

  const connect = useCallback(() => {
    if (username.trim()) {
      setIsConnecting(true);
      setAskForUsername(false);
      getMedia();
    }
  }, [username]);

  const toggleChat = useCallback(() => {
    setModal((prev) => {
      if (!prev) {
        setNewMessages(0);
      }
      return !prev;
    });
  }, []);

  const sortedVideos = React.useMemo(() => {
    return [...videos].sort((a, b) => {
      const aIsPinned = pinnedVideos.includes(a.socketId);
      const bIsPinned = pinnedVideos.includes(b.socketId);
      return bIsPinned - aIsPinned;
    });
  }, [videos, pinnedVideos]);

  const handleLocalDoubleClick = useCallback((e) => {
    handleVideoDoubleClick("local", e.target);
  }, [handleVideoDoubleClick]);

  const handleLocalPinToggle = useCallback(() => {
    togglePin("local");
  }, [togglePin]);

  return (
    <div className={styles.mainContainer}>
      {askForUsername ? (
        <div className={styles.lobbyContainer}>
          <div className={styles.lobbyCard}>
            <h1 className={styles.lobbyTitle}>Join Video Conference</h1>
            <p className={styles.lobbySubtitle}>Enter your name to get started</p>
            
            <div className={styles.previewContainer}>
              <video
                ref={localVideoref}
                autoPlay
                muted
                className={styles.previewVideo}
              ></video>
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
              onKeyPress={(e) => e.key === "Enter" && connect()}
              autoFocus
            />
            
            <Button
              fullWidth
              variant="contained"
              onClick={connect}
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
      ) : (
        <div className={styles.meetVideoContainer}>
          {showModal && (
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
                    <Tooltip title={showClearConfirm ? "Click again to confirm" : "Clear all messages"}>
                      <IconButton 
                        onClick={handleClearChat} 
                        size="small"
                        className={showClearConfirm ? styles.clearChatConfirm : styles.clearChatButton}
                      >
                        {showClearConfirm ? <DeleteSweepIcon /> : <DeleteIcon />}
                      </IconButton>
                    </Tooltip>
                    <IconButton onClick={toggleChat} size="small">
                      <CloseIcon />
                    </IconButton>
                  </div>
                </div>

                {showClearConfirm && (
                  <div className={styles.clearConfirmBanner}>
                    <p>⚠️ Click delete again to clear all messages</p>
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
                    placeholder="Type a message..."
                    variant="outlined"
                    size="small"
                  />
                  <IconButton
                    onClick={sendMessage}
                    color="primary"
                    disabled={!message.trim()}
                  >
                    <SendIcon />
                  </IconButton>
                </div>
              </div>
            </div>
          )}

          <div className={styles.videoGrid}>
            <div 
              className={`${styles.localVideoWrapper} ${
                pinnedVideos.includes("local") ? styles.pinnedVideo : ""
              }`}
            >
              <video
                className={styles.localVideo}
                ref={localVideoref}
                autoPlay
                muted
                playsInline
                onDoubleClick={handleLocalDoubleClick}
              />
              <div className={styles.videoLabel}>
                You {screen && "(Sharing Screen)"}
                {pinnedVideos.includes("local") && " - Pinned"}
              </div>
              <div className={styles.videoControls}>
                <IconButton
                  size="small"
                  className={`${styles.pinButton} ${
                    pinnedVideos.includes("local") ? styles.pinned : ""
                  }`}
                  onClick={handleLocalPinToggle}
                >
                  <PushPinIcon fontSize="small" />
                </IconButton>
              </div>
            </div>

            {sortedVideos.map((video) => (
              <RemoteVideoWrapper
                key={video.socketId}
                video={video}
                isPinned={pinnedVideos.includes(video.socketId)}
                onTogglePin={() => togglePin(video.socketId)}
                onDoubleClick={() => {
                  const videoElement = document.querySelector(
                    `[data-socket-id="${video.socketId}"]`
                  );
                  if (videoElement) {
                    handleVideoDoubleClick(video.socketId, videoElement);
                  }
                }}
              />
            ))}
          </div>

          <div className={styles.controlsContainer}>
            <div className={styles.buttonContainers}>
              <IconButton
                onClick={handleVideo}
                className={`${styles.controlButton} ${!video ? styles.buttonOff : ""}`}
              >
                {video ? <VideocamIcon /> : <VideocamOffIcon />}
              </IconButton>

              <IconButton
                onClick={handleAudio}
                className={`${styles.controlButton} ${!audio ? styles.buttonOff : ""}`}
              >
                {audio ? <MicIcon /> : <MicOffIcon />}
              </IconButton>

              {screenAvailable && (
                <IconButton
                  onClick={handleScreen}
                  className={`${styles.controlButton} ${screen ? styles.buttonActive : ""}`}
                >
                  {screen ? <StopScreenShareIcon /> : <ScreenShareIcon />}
                </IconButton>
              )}

              <IconButton onClick={handleEndCall} className={styles.endCallButton}>
                <CallEndIcon />
              </IconButton>

              <Badge badgeContent={newMessages} color="error">
                <IconButton onClick={toggleChat} className={styles.controlButton}>
                  <ChatIcon />
                </IconButton>
              </Badge>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
// some more simple
// import React, { useEffect, useRef, useState, useCallback, memo } from "react";
// import { useNavigate } from "react-router-dom";
// import io from "socket.io-client";
// import { Badge, IconButton, TextField, Button, Avatar } from "@mui/material";
// import {
//   Videocam as VideocamIcon,
//   VideocamOff as VideocamOffIcon,
//   CallEnd as CallEndIcon,
//   Mic as MicIcon,
//   MicOff as MicOffIcon,
//   ScreenShare as ScreenShareIcon,
//   StopScreenShare as StopScreenShareIcon,
//   Chat as ChatIcon,
//   Send as SendIcon,
//   Close as CloseIcon,
//   PushPin as PushPinIcon,
// } from "@mui/icons-material";
// import styles from "../styles/videoComponent.module.css";
// import server from "../environment";

// const server_url = server;
// let connections = {};

// const peerConfigConnections = {
//   iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
// };

// // Generate unique meeting ID from URL
// const getMeetingId = () => {
//   return window.location.href;
// };

// // LocalStorage key for current meeting
// const getStorageKey = () => {
//   return `meeting_chat_${btoa(getMeetingId())}`; // Base64 encode URL for safe key
// };

// // Clear all meeting-related data from localStorage
// const clearMeetingStorage = () => {
//   const currentKey = getStorageKey();
  
//   // Remove current meeting chat
//   localStorage.removeItem(currentKey);
  
//   // Clean up old meeting chats (optional - prevents localStorage bloat)
//   const allKeys = Object.keys(localStorage);
//   allKeys.forEach(key => {
//     if (key.startsWith('meeting_chat_')) {
//       // Check if data is older than 24 hours
//       try {
//         const data = JSON.parse(localStorage.getItem(key));
//         const timestamp = data?.timestamp || 0;
//         const hoursPassed = (Date.now() - timestamp) / (1000 * 60 * 60);
        
//         if (hoursPassed > 24) {
//           localStorage.removeItem(key);
//           console.log(`Cleaned up old meeting data: ${key}`);
//         }
//       } catch (e) {
//         // Invalid data, remove it
//         localStorage.removeItem(key);
//       }
//     }
//   });
  
//   console.log('Meeting storage cleared');
// };

// // Save messages to localStorage
// const saveChatToStorage = (messages) => {
//   const storageKey = getStorageKey();
//   const data = {
//     messages,
//     timestamp: Date.now(),
//     meetingId: getMeetingId()
//   };
  
//   try {
//     localStorage.setItem(storageKey, JSON.stringify(data));
//   } catch (e) {
//     console.error('Failed to save chat to localStorage:', e);
//     // If quota exceeded, clear old data and try again
//     if (e.name === 'QuotaExceededError') {
//       clearMeetingStorage();
//       try {
//         localStorage.setItem(storageKey, JSON.stringify(data));
//       } catch (retryError) {
//         console.error('Still failed after cleanup:', retryError);
//       }
//     }
//   }
// };

// // Load messages from localStorage
// const loadChatFromStorage = () => {
//   const storageKey = getStorageKey();
  
//   try {
//     const data = localStorage.getItem(storageKey);
//     if (data) {
//       const parsed = JSON.parse(data);
//       return parsed.messages || [];
//     }
//   } catch (e) {
//     console.error('Failed to load chat from localStorage:', e);
//   }
  
//   return [];
// };

// // Memoized Video Component
// const VideoElement = memo(({ 
//   videoRef, 
//   stream, 
//   muted = false, 
//   isLocal = false,
//   socketId,
//   onDoubleClick
// }) => {
//   useEffect(() => {
//     if (videoRef.current && stream) {
//       videoRef.current.srcObject = stream;
//     }
//   }, [stream]);

//   return (
//     <video
//       ref={videoRef}
//       autoPlay
//       muted={muted}
//       playsInline
//       className={isLocal ? styles.localVideo : styles.remoteVideo}
//       onDoubleClick={onDoubleClick}
//     />
//   );
// });

// VideoElement.displayName = 'VideoElement';

// // Memoized Remote Video Wrapper
// const RemoteVideoWrapper = memo(({ 
//   video, 
//   isPinned, 
//   onTogglePin, 
//   onDoubleClick 
// }) => {
//   const videoRef = useRef(null);

//   return (
//     <div
//       className={`${styles.remoteVideoWrapper} ${
//         isPinned ? styles.pinnedVideo : ""
//       }`}
//     >
//       <VideoElement
//         videoRef={videoRef}
//         stream={video.stream}
//         socketId={video.socketId}
//         onDoubleClick={onDoubleClick}
//       />
//       <div className={styles.videoLabel}>
//         Participant
//         {isPinned && " - Pinned"}
//       </div>
//       <div className={styles.videoControls}>
//         <IconButton
//           size="small"
//           className={`${styles.pinButton} ${
//             isPinned ? styles.pinned : ""
//           }`}
//           onClick={onTogglePin}
//         >
//           <PushPinIcon fontSize="small" />
//         </IconButton>
//       </div>
//     </div>
//   );
// }, (prevProps, nextProps) => {
//   return (
//     prevProps.video.socketId === nextProps.video.socketId &&
//     prevProps.video.stream === nextProps.video.stream &&
//     prevProps.isPinned === nextProps.isPinned
//   );
// });

// RemoteVideoWrapper.displayName = 'RemoteVideoWrapper';

// // Memoized Chat Message Component
// const ChatMessage = memo(({ item, isOwnMessage }) => (
//   <div
//     className={`${styles.messageItem} ${
//       isOwnMessage ? styles.myMessage : styles.otherMessage
//     }`}
//   >
//     <p className={styles.messageSender}>{item.sender}</p>
//     <p className={styles.messageData}>{item.data}</p>
//   </div>
// ));

// ChatMessage.displayName = 'ChatMessage';

// export default function VideoMeetComponent() {
//   const socketRef = useRef();
//   const socketIdRef = useRef();
//   const localVideoref = useRef();
//   const chatDisplayRef = useRef();
//   const isCleanedUp = useRef(false);

//   const [videoAvailable, setVideoAvailable] = useState(true);
//   const [audioAvailable, setAudioAvailable] = useState(true);
//   const [video, setVideo] = useState(false);
//   const [audio, setAudio] = useState(false);
//   const [screen, setScreen] = useState(false);
//   const [showModal, setModal] = useState(false);
//   const [screenAvailable, setScreenAvailable] = useState(false);
//   const [messages, setMessages] = useState([]);
//   const [message, setMessage] = useState("");
//   const [newMessages, setNewMessages] = useState(0);
//   const [askForUsername, setAskForUsername] = useState(true);
//   const [username, setUsername] = useState("");
//   const videoRef = useRef([]);
//   const [videos, setVideos] = useState([]);
//   const [isConnecting, setIsConnecting] = useState(false);
  
//   const [pinnedVideos, setPinnedVideos] = useState([]);
//   const [isFullscreen, setIsFullscreen] = useState(false);
//   const [fullscreenVideo, setFullscreenVideo] = useState(null);

//   const routeTo = useNavigate();

//   useEffect(() => {
//     checkPermissions();
    
//     // Clear localStorage when starting a new meeting
//     console.log('Initializing new meeting...');
//     clearMeetingStorage();
    
//     const handleFullscreenChange = () => {
//       setIsFullscreen(!!document.fullscreenElement);
//       if (!document.fullscreenElement) {
//         setFullscreenVideo(null);
//       }
//     };

//     // Handle browser/tab close
//     const handleBeforeUnload = () => {
//       if (!isCleanedUp.current) {
//         cleanupMeeting();
//         isCleanedUp.current = true;
//       }
//     };

//     // Handle visibility change (tab switching)
//     const handleVisibilityChange = () => {
//       if (document.hidden) {
//         // Save current state when tab becomes hidden
//         saveChatToStorage(messages);
//       }
//     };

//     document.addEventListener("fullscreenchange", handleFullscreenChange);
//     document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
//     document.addEventListener("mozfullscreenchange", handleFullscreenChange);
//     document.addEventListener("MSFullscreenChange", handleFullscreenChange);
//     window.addEventListener("beforeunload", handleBeforeUnload);
//     document.addEventListener("visibilitychange", handleVisibilityChange);

//     return () => {
//       document.removeEventListener("fullscreenchange", handleFullscreenChange);
//       document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
//       document.removeEventListener("mozfullscreenchange", handleFullscreenChange);
//       document.removeEventListener("MSFullscreenChange", handleFullscreenChange);
//       window.removeEventListener("beforeunload", handleBeforeUnload);
//       document.removeEventListener("visibilitychange", handleVisibilityChange);
      
//       // Final cleanup on unmount
//       if (!isCleanedUp.current) {
//         cleanupMeeting();
//         isCleanedUp.current = true;
//       }
//     };
//   }, []);

//   // Save messages to localStorage whenever they change
//   useEffect(() => {
//     if (messages.length > 0) {
//       saveChatToStorage(messages);
//     }
//   }, [messages]);

//   // Auto-scroll chat to bottom
//   useEffect(() => {
//     if (chatDisplayRef.current) {
//       chatDisplayRef.current.scrollTop = chatDisplayRef.current.scrollHeight;
//     }
//   }, [messages]);

//   const checkPermissions = async () => {
//     try {
//       try {
//         await navigator.mediaDevices.getUserMedia({ video: true });
//         setVideoAvailable(true);
//       } catch (e) {
//         console.log("Video permission denied");
//         setVideoAvailable(false);
//       }

//       try {
//         await navigator.mediaDevices.getUserMedia({ audio: true });
//         setAudioAvailable(true);
//       } catch (e) {
//         console.log("Audio permission denied");
//         setAudioAvailable(false);
//       }

//       if (navigator.mediaDevices.getDisplayMedia) {
//         setScreenAvailable(true);
//       }
//     } catch (error) {
//       console.log("Error checking permissions:", error);
//     }
//   };

//   const getMedia = () => {
//     setVideo(false);
//     setAudio(false);
//     connectToSocketServer();
//   };

//   const getUserMedia = async () => {
//     if (video || audio) {
//       try {
//         const stream = await navigator.mediaDevices.getUserMedia({
//           video: video && videoAvailable,
//           audio: audio && audioAvailable,
//         });
        
//         if (window.localStream) {
//           window.localStream.getTracks().forEach((track) => track.stop());
//         }

//         window.localStream = stream;
//         if (localVideoref.current) {
//           localVideoref.current.srcObject = stream;
//         }

//         updatePeerConnections(stream);
//       } catch (e) {
//         console.log("Error getting user media:", e);
//       }
//     } else {
//       if (window.localStream) {
//         window.localStream.getTracks().forEach((track) => track.stop());
//       }
      
//       const blackStream = createBlackSilenceStream();
//       window.localStream = blackStream;
//       if (localVideoref.current) {
//         localVideoref.current.srcObject = blackStream;
//       }
      
//       updatePeerConnections(blackStream);
//     }
//   };

//   const getDisplayMedia = async () => {
//     if (screen) {
//       try {
//         const stream = await navigator.mediaDevices.getDisplayMedia({
//           video: true,
//           audio: true,
//         });

//         if (window.localStream) {
//           window.localStream.getTracks().forEach((track) => track.stop());
//         }

//         window.localStream = stream;
//         if (localVideoref.current) {
//           localVideoref.current.srcObject = stream;
//         }

//         stream.getVideoTracks()[0].onended = () => {
//           setScreen(false);
//           getUserMedia();
//         };

//         updatePeerConnections(stream);
//       } catch (e) {
//         console.log("Error getting display media:", e);
//         setScreen(false);
//       }
//     }
//   };

//   const updatePeerConnections = (stream) => {
//     for (let id in connections) {
//       if (id === socketIdRef.current) continue;

//       const senders = connections[id].getSenders();
//       senders.forEach((sender) => connections[id].removeTrack(sender));

//       stream.getTracks().forEach((track) => {
//         connections[id].addTrack(track, stream);
//       });

//       connections[id]
//         .createOffer()
//         .then((description) => {
//           return connections[id].setLocalDescription(description);
//         })
//         .then(() => {
//           socketRef.current.emit(
//             "signal",
//             id,
//             JSON.stringify({ sdp: connections[id].localDescription })
//           );
//         })
//         .catch((e) => console.log(e));
//     }
//   };

//   const createBlackSilenceStream = () => {
//     const canvas = document.createElement("canvas");
//     canvas.width = 640;
//     canvas.height = 480;
//     const ctx = canvas.getContext("2d");
//     ctx.fillRect(0, 0, 640, 480);
    
//     const audioContext = new AudioContext();
//     const oscillator = audioContext.createOscillator();
//     const dst = oscillator.connect(audioContext.createMediaStreamDestination());
//     oscillator.start();
    
//     const videoTrack = canvas.captureStream().getVideoTracks()[0];
//     const audioTrack = dst.stream.getAudioTracks()[0];
    
//     videoTrack.enabled = false;
//     audioTrack.enabled = false;
    
//     return new MediaStream([videoTrack, audioTrack]);
//   };

//   const connectToSocketServer = () => {
//     socketRef.current = io.connect(server_url, { secure: false });

//     socketRef.current.on("signal", gotMessageFromServer);

//     socketRef.current.on("connect", () => {
//       socketRef.current.emit("join-call", window.location.href);
//       socketIdRef.current = socketRef.current.id;

//       // Load any existing chat history from localStorage
//       const savedMessages = loadChatFromStorage();
//       if (savedMessages.length > 0) {
//         setMessages(savedMessages);
//         console.log(`Restored ${savedMessages.length} messages from localStorage`);
//       }

//       socketRef.current.on('chat-history', (history) => {
//         // Merge server history with local storage
//         const mergedMessages = [...savedMessages, ...history];
//         const uniqueMessages = mergedMessages.filter((msg, index, self) =>
//           index === self.findIndex((m) => 
//             m.data === msg.data && m.sender === msg.sender && m.timestamp === msg.timestamp
//           )
//         );
//         setMessages(uniqueMessages);
//         console.log(`Loaded chat history: ${uniqueMessages.length} messages`);
//       });

//       socketRef.current.on("chat-message", addMessage);

//       socketRef.current.on("user-left", (id) => {
//         setVideos((videos) => videos.filter((video) => video.socketId !== id));
//         setPinnedVideos((pinned) => pinned.filter((pinnedId) => pinnedId !== id));
//         if (connections[id]) {
//           connections[id].close();
//           delete connections[id];
//         }
//       });

//       socketRef.current.on("user-joined", (id, clients) => {
//         clients.forEach((socketListId) => {
//           connections[socketListId] = new RTCPeerConnection(peerConfigConnections);

//           connections[socketListId].onicecandidate = function (event) {
//             if (event.candidate != null) {
//               socketRef.current.emit(
//                 "signal",
//                 socketListId,
//                 JSON.stringify({ ice: event.candidate })
//               );
//             }
//           };

//           connections[socketListId].ontrack = (event) => {
//             const [stream] = event.streams;
            
//             setVideos((prevVideos) => {
//               const existingIndex = prevVideos.findIndex(
//                 (v) => v.socketId === socketListId
//               );

//               if (existingIndex !== -1) {
//                 const updated = [...prevVideos];
//                 updated[existingIndex] = {
//                   ...updated[existingIndex],
//                   stream: stream,
//                 };
//                 videoRef.current = updated;
//                 return updated;
//               } else {
//                 const newVideo = {
//                   socketId: socketListId,
//                   stream: stream,
//                 };
//                 const updated = [...prevVideos, newVideo];
//                 videoRef.current = updated;
//                 return updated;
//               }
//             });
//           };

//           if (window.localStream) {
//             window.localStream.getTracks().forEach((track) => {
//               connections[socketListId].addTrack(track, window.localStream);
//             });
//           } else {
//             const blackStream = createBlackSilenceStream();
//             window.localStream = blackStream;
//             blackStream.getTracks().forEach((track) => {
//               connections[socketListId].addTrack(track, window.localStream);
//             });
//           }
//         });

//         if (id === socketIdRef.current) {
//           for (let id2 in connections) {
//             if (id2 === socketIdRef.current) continue;

//             connections[id2]
//               .createOffer()
//               .then((description) => {
//                 return connections[id2].setLocalDescription(description);
//               })
//               .then(() => {
//                 socketRef.current.emit(
//                   "signal",
//                   id2,
//                   JSON.stringify({ sdp: connections[id2].localDescription })
//                 );
//               })
//               .catch((e) => console.log(e));
//           }
//         }
//       });
//     });
//   };

//   const gotMessageFromServer = (fromId, message) => {
//     const signal = JSON.parse(message);

//     if (fromId !== socketIdRef.current) {
//       if (signal.sdp) {
//         connections[fromId]
//           .setRemoteDescription(new RTCSessionDescription(signal.sdp))
//           .then(() => {
//             if (signal.sdp.type === "offer") {
//               connections[fromId]
//                 .createAnswer()
//                 .then((description) => {
//                   return connections[fromId].setLocalDescription(description);
//                 })
//                 .then(() => {
//                   socketRef.current.emit(
//                     "signal",
//                     fromId,
//                     JSON.stringify({
//                       sdp: connections[fromId].localDescription,
//                     })
//                   );
//                 })
//                 .catch((e) => console.log(e));
//             }
//           })
//           .catch((e) => console.log(e));
//       }

//       if (signal.ice) {
//         connections[fromId]
//           .addIceCandidate(new RTCIceCandidate(signal.ice))
//           .catch((e) => console.log(e));
//       }
//     }
//   };

//   const handleVideoDoubleClick = useCallback((socketId, videoElement) => {
//     if (!document.fullscreenElement) {
//       enterFullscreen(socketId, videoElement);
//     } else {
//       exitFullscreen();
//     }
//   }, []);

//   const enterFullscreen = useCallback((socketId, element) => {
//     const container = element.parentElement;
    
//     if (container.requestFullscreen) {
//       container.requestFullscreen();
//     } else if (container.webkitRequestFullscreen) {
//       container.webkitRequestFullscreen();
//     } else if (container.mozRequestFullScreen) {
//       container.mozRequestFullScreen();
//     } else if (container.msRequestFullscreen) {
//       container.msRequestFullscreen();
//     }
    
//     setFullscreenVideo(socketId);
//   }, []);

//   const exitFullscreen = useCallback(() => {
//     if (document.exitFullscreen) {
//       document.exitFullscreen();
//     } else if (document.webkitExitFullscreen) {
//       document.webkitExitFullscreen();
//     } else if (document.mozCancelFullScreen) {
//       document.mozCancelFullScreen();
//     } else if (document.msExitFullscreen) {
//       document.msExitFullscreen();
//     }
    
//     setFullscreenVideo(null);
//   }, []);

//   const togglePin = useCallback((socketId) => {
//     setPinnedVideos((prevPinned) => {
//       if (prevPinned.includes(socketId)) {
//         return prevPinned.filter((id) => id !== socketId);
//       } else {
//         return [...prevPinned, socketId];
//       }
//     });
//   }, []);

//   const handleVideo = useCallback(() => {
//     setVideo((prev) => !prev);
//   }, []);

//   const handleAudio = useCallback(() => {
//     setAudio((prev) => !prev);
//   }, []);

//   const handleScreen = useCallback(() => {
//     setScreen((prev) => {
//       if (!prev) {
//         setVideo(false);
//         setAudio(false);
//       }
//       return !prev;
//     });
//   }, []);

//   useEffect(() => {
//     if (!askForUsername && socketRef.current) {
//       getUserMedia();
//     }
//   }, [video, audio]);

//   useEffect(() => {
//     if (screen) {
//       getDisplayMedia();
//     } else if (!askForUsername) {
//       getUserMedia();
//     }
//   }, [screen]);

//   // Clean up meeting data
//   const cleanupMeeting = useCallback(() => {
//     // Clear local chat messages from state
//     setMessages([]);
    
//     // Clear localStorage for this meeting
//     clearMeetingStorage();
    
//     // Emit leave event to server
//     if (socketRef.current) {
//       socketRef.current.emit('leave-meeting');
//     }
    
//     console.log("Complete cleanup: State and localStorage cleared");
//   }, []);

//   const handleEndCall = useCallback(() => {
//     try {
//       if (window.localStream) {
//         window.localStream.getTracks().forEach((track) => track.stop());
//       }
      
//       for (let id in connections) {
//         connections[id].close();
//       }
      
//       // Clean up meeting and chat
//       if (!isCleanedUp.current) {
//         cleanupMeeting();
//         isCleanedUp.current = true;
//       }
      
//       if (socketRef.current) {
//         socketRef.current.disconnect();
//       }
//     } catch (e) {
//       console.log(e);
//     }
//     routeTo("/home");
//   }, [routeTo, cleanupMeeting]);

//   const addMessage = useCallback((data, sender, socketIdSender) => {
//     const newMessage = {
//       sender: sender,
//       data: data,
//       socketId: socketIdSender,
//       timestamp: Date.now()
//     };
    
//     setMessages((prevMessages) => [...prevMessages, newMessage]);
    
//     if (socketIdSender !== socketIdRef.current) {
//       setNewMessages((prev) => prev + 1);
//     }
//   }, []);

//   const sendMessage = useCallback(() => {
//     if (message.trim() && socketRef.current) {
//       socketRef.current.emit("chat-message", message, username);
//       setMessage("");
//     }
//   }, [message, username]);

//   const handleKeyPress = useCallback((e) => {
//     if (e.key === "Enter" && !e.shiftKey) {
//       e.preventDefault();
//       sendMessage();
//     }
//   }, [sendMessage]);

//   const connect = useCallback(() => {
//     if (username.trim()) {
//       setIsConnecting(true);
//       setAskForUsername(false);
//       getMedia();
//     }
//   }, [username]);

//   const toggleChat = useCallback(() => {
//     setModal((prev) => {
//       if (!prev) {
//         setNewMessages(0);
//       }
//       return !prev;
//     });
//   }, []);

//   const sortedVideos = React.useMemo(() => {
//     return [...videos].sort((a, b) => {
//       const aIsPinned = pinnedVideos.includes(a.socketId);
//       const bIsPinned = pinnedVideos.includes(b.socketId);
//       return bIsPinned - aIsPinned;
//     });
//   }, [videos, pinnedVideos]);

//   const handleLocalDoubleClick = useCallback((e) => {
//     handleVideoDoubleClick("local", e.target);
//   }, [handleVideoDoubleClick]);

//   const handleLocalPinToggle = useCallback(() => {
//     togglePin("local");
//   }, [togglePin]);

//   return (
//     <div className={styles.mainContainer}>
//       {askForUsername ? (
//         <div className={styles.lobbyContainer}>
//           <div className={styles.lobbyCard}>
//             <h1 className={styles.lobbyTitle}>Join Video Conference</h1>
//             <p className={styles.lobbySubtitle}>Enter your name to get started</p>
            
//             <div className={styles.previewContainer}>
//               <video
//                 ref={localVideoref}
//                 autoPlay
//                 muted
//                 className={styles.previewVideo}
//               ></video>
//               <div className={styles.previewOverlay}>
//                 <Avatar className={styles.previewAvatar}>
//                   {username.charAt(0).toUpperCase() || "?"}
//                 </Avatar>
//               </div>
//             </div>

//             <TextField
//               fullWidth
//               id="username-input"
//               label="Your Name"
//               value={username}
//               onChange={(e) => setUsername(e.target.value)}
//               variant="outlined"
//               className={styles.usernameInput}
//               onKeyPress={(e) => e.key === "Enter" && connect()}
//               autoFocus
//             />
            
//             <Button
//               fullWidth
//               variant="contained"
//               onClick={connect}
//               disabled={!username.trim() || isConnecting}
//               className={styles.joinButton}
//               size="large"
//             >
//               {isConnecting ? "Joining..." : "Join Meeting"}
//             </Button>

//             <div className={styles.permissionInfo}>
//               <p>Camera: {videoAvailable ? "✓ Available" : "✗ Not available"}</p>
//               <p>Microphone: {audioAvailable ? "✓ Available" : "✗ Not available"}</p>
//               <p className={styles.securityNote}>
//                 🔒 Chat messages are private and automatically deleted when the meeting ends
//               </p>
//             </div>
//           </div>
//         </div>
//       ) : (
//         <div className={styles.meetVideoContainer}>
//           {showModal && (
//             <div className={styles.chatRoom}>
//               <div className={styles.chatContainer}>
//                 <div className={styles.chatHeader}>
//                   <div>
//                     <h2>Chat</h2>
//                     <p className={styles.chatSecurityBadge}>🔒 Auto-delete enabled</p>
//                   </div>
//                   <IconButton onClick={toggleChat} size="small">
//                     <CloseIcon />
//                   </IconButton>
//                 </div>

//                 <div className={styles.chattingDisplay} ref={chatDisplayRef}>
//                   {messages.length > 0 ? (
//                     messages.map((item, index) => (
//                       <ChatMessage
//                         key={`${item.timestamp}-${index}`}
//                         item={item}
//                         isOwnMessage={item.sender === username}
//                       />
//                     ))
//                   ) : (
//                     <div className={styles.noMessages}>
//                       <p>No messages yet</p>
//                       <p>Start the conversation!</p>
//                       <p className={styles.securityHint}>
//                         🔒 All messages will be automatically deleted when you leave
//                       </p>
//                     </div>
//                   )}
//                 </div>

//                 <div className={styles.chattingArea}>
//                   <TextField
//                     fullWidth
//                     value={message}
//                     onChange={(e) => setMessage(e.target.value)}
//                     onKeyPress={handleKeyPress}
//                     placeholder="Type a message..."
//                     variant="outlined"
//                     size="small"
//                   />
//                   <IconButton
//                     onClick={sendMessage}
//                     color="primary"
//                     disabled={!message.trim()}
//                   >
//                     <SendIcon />
//                   </IconButton>
//                 </div>
//               </div>
//             </div>
//           )}

//           <div className={styles.videoGrid}>
//             <div 
//               className={`${styles.localVideoWrapper} ${
//                 pinnedVideos.includes("local") ? styles.pinnedVideo : ""
//               }`}
//             >
//               <video
//                 className={styles.localVideo}
//                 ref={localVideoref}
//                 autoPlay
//                 muted
//                 playsInline
//                 onDoubleClick={handleLocalDoubleClick}
//               />
//               <div className={styles.videoLabel}>
//                 You {screen && "(Sharing Screen)"}
//                 {pinnedVideos.includes("local") && " - Pinned"}
//               </div>
//               <div className={styles.videoControls}>
//                 <IconButton
//                   size="small"
//                   className={`${styles.pinButton} ${
//                     pinnedVideos.includes("local") ? styles.pinned : ""
//                   }`}
//                   onClick={handleLocalPinToggle}
//                 >
//                   <PushPinIcon fontSize="small" />
//                 </IconButton>
//               </div>
//             </div>

//             {sortedVideos.map((video) => (
//               <RemoteVideoWrapper
//                 key={video.socketId}
//                 video={video}
//                 isPinned={pinnedVideos.includes(video.socketId)}
//                 onTogglePin={() => togglePin(video.socketId)}
//                 onDoubleClick={() => {
//                   const videoElement = document.querySelector(
//                     `[data-socket-id="${video.socketId}"]`
//                   );
//                   if (videoElement) {
//                     handleVideoDoubleClick(video.socketId, videoElement);
//                   }
//                 }}
//               />
//             ))}
//           </div>

//           <div className={styles.controlsContainer}>
//             <div className={styles.buttonContainers}>
//               <IconButton
//                 onClick={handleVideo}
//                 className={`${styles.controlButton} ${!video ? styles.buttonOff : ""}`}
//               >
//                 {video ? <VideocamIcon /> : <VideocamOffIcon />}
//               </IconButton>

//               <IconButton
//                 onClick={handleAudio}
//                 className={`${styles.controlButton} ${!audio ? styles.buttonOff : ""}`}
//               >
//                 {audio ? <MicIcon /> : <MicOffIcon />}
//               </IconButton>

//               {screenAvailable && (
//                 <IconButton
//                   onClick={handleScreen}
//                   className={`${styles.controlButton} ${screen ? styles.buttonActive : ""}`}
//                 >
//                   {screen ? <StopScreenShareIcon /> : <ScreenShareIcon />}
//                 </IconButton>
//               )}

//               <IconButton onClick={handleEndCall} className={styles.endCallButton}>
//                 <CallEndIcon />
//               </IconButton>

//               <Badge badgeContent={newMessages} color="error">
//                 <IconButton onClick={toggleChat} className={styles.controlButton}>
//                   <ChatIcon />
//                 </IconButton>
//               </Badge>
//             </div>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }

// // no flickering
// // import React, { useEffect, useRef, useState, useCallback, memo } from "react";
// // import { useNavigate } from "react-router-dom";
// // import io from "socket.io-client";
// // import { Badge, IconButton, TextField, Button, Avatar } from "@mui/material";
// // import {
// //   Videocam as VideocamIcon,
// //   VideocamOff as VideocamOffIcon,
// //   CallEnd as CallEndIcon,
// //   Mic as MicIcon,
// //   MicOff as MicOffIcon,
// //   ScreenShare as ScreenShareIcon,
// //   StopScreenShare as StopScreenShareIcon,
// //   Chat as ChatIcon,
// //   Send as SendIcon,
// //   Close as CloseIcon,
// //   PushPin as PushPinIcon,
// // } from "@mui/icons-material";
// // import styles from "../styles/videoComponent.module.css";
// // import server from "../environment";

// // const server_url = server;
// // let connections = {};

// // const peerConfigConnections = {
// //   iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
// // };

// // // Memoized Video Component to prevent re-renders
// // const VideoElement = memo(({ 
// //   videoRef, 
// //   stream, 
// //   muted = false, 
// //   isLocal = false,
// //   socketId,
// //   onDoubleClick
// // }) => {
// //   useEffect(() => {
// //     if (videoRef.current && stream) {
// //       videoRef.current.srcObject = stream;
// //     }
// //   }, [stream]);

// //   return (
// //     <video
// //       ref={videoRef}
// //       autoPlay
// //       muted={muted}
// //       playsInline
// //       className={isLocal ? styles.localVideo : styles.remoteVideo}
// //       onDoubleClick={onDoubleClick}
// //     />
// //   );
// // });

// // VideoElement.displayName = 'VideoElement';

// // // Memoized Remote Video Wrapper
// // const RemoteVideoWrapper = memo(({ 
// //   video, 
// //   isPinned, 
// //   onTogglePin, 
// //   onDoubleClick 
// // }) => {
// //   const videoRef = useRef(null);

// //   return (
// //     <div
// //       className={`${styles.remoteVideoWrapper} ${
// //         isPinned ? styles.pinnedVideo : ""
// //       }`}
// //     >
// //       <VideoElement
// //         videoRef={videoRef}
// //         stream={video.stream}
// //         socketId={video.socketId}
// //         onDoubleClick={onDoubleClick}
// //       />
// //       <div className={styles.videoLabel}>
// //         Participant
// //         {isPinned && " - Pinned"}
// //       </div>
// //       <div className={styles.videoControls}>
// //         <IconButton
// //           size="small"
// //           className={`${styles.pinButton} ${
// //             isPinned ? styles.pinned : ""
// //           }`}
// //           onClick={onTogglePin}
// //         >
// //           <PushPinIcon fontSize="small" />
// //         </IconButton>
// //       </div>
// //     </div>
// //   );
// // }, (prevProps, nextProps) => {
// //   // Custom comparison to prevent unnecessary re-renders
// //   return (
// //     prevProps.video.socketId === nextProps.video.socketId &&
// //     prevProps.video.stream === nextProps.video.stream &&
// //     prevProps.isPinned === nextProps.isPinned
// //   );
// // });

// // RemoteVideoWrapper.displayName = 'RemoteVideoWrapper';

// // // Memoized Chat Message Component
// // const ChatMessage = memo(({ item, isOwnMessage }) => (
// //   <div
// //     className={`${styles.messageItem} ${
// //       isOwnMessage ? styles.myMessage : styles.otherMessage
// //     }`}
// //   >
// //     <p className={styles.messageSender}>{item.sender}</p>
// //     <p className={styles.messageData}>{item.data}</p>
// //   </div>
// // ));

// // ChatMessage.displayName = 'ChatMessage';

// // export default function VideoMeetComponent() {
// //   const socketRef = useRef();
// //   const socketIdRef = useRef();
// //   const localVideoref = useRef();

// //   const [videoAvailable, setVideoAvailable] = useState(true);
// //   const [audioAvailable, setAudioAvailable] = useState(true);
// //   const [video, setVideo] = useState(false);
// //   const [audio, setAudio] = useState(false);
// //   const [screen, setScreen] = useState(false);
// //   const [showModal, setModal] = useState(false);
// //   const [screenAvailable, setScreenAvailable] = useState(false);
// //   const [messages, setMessages] = useState([]);
// //   const [message, setMessage] = useState("");
// //   const [newMessages, setNewMessages] = useState(0);
// //   const [askForUsername, setAskForUsername] = useState(true);
// //   const [username, setUsername] = useState("");
// //   const videoRef = useRef([]);
// //   const [videos, setVideos] = useState([]);
// //   const [isConnecting, setIsConnecting] = useState(false);
  
// //   const [pinnedVideos, setPinnedVideos] = useState([]);
// //   const [isFullscreen, setIsFullscreen] = useState(false);
// //   const [fullscreenVideo, setFullscreenVideo] = useState(null);

// //   const routeTo = useNavigate();

// //   useEffect(() => {
// //     checkPermissions();
    
// //     const handleFullscreenChange = () => {
// //       setIsFullscreen(!!document.fullscreenElement);
// //       if (!document.fullscreenElement) {
// //         setFullscreenVideo(null);
// //       }
// //     };

// //     document.addEventListener("fullscreenchange", handleFullscreenChange);
// //     document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
// //     document.addEventListener("mozfullscreenchange", handleFullscreenChange);
// //     document.addEventListener("MSFullscreenChange", handleFullscreenChange);

// //     return () => {
// //       document.removeEventListener("fullscreenchange", handleFullscreenChange);
// //       document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
// //       document.removeEventListener("mozfullscreenchange", handleFullscreenChange);
// //       document.removeEventListener("MSFullscreenChange", handleFullscreenChange);
// //     };
// //   }, []);

// //   const checkPermissions = async () => {
// //     try {
// //       try {
// //         await navigator.mediaDevices.getUserMedia({ video: true });
// //         setVideoAvailable(true);
// //       } catch (e) {
// //         console.log("Video permission denied");
// //         setVideoAvailable(false);
// //       }

// //       try {
// //         await navigator.mediaDevices.getUserMedia({ audio: true });
// //         setAudioAvailable(true);
// //       } catch (e) {
// //         console.log("Audio permission denied");
// //         setAudioAvailable(false);
// //       }

// //       if (navigator.mediaDevices.getDisplayMedia) {
// //         setScreenAvailable(true);
// //       }
// //     } catch (error) {
// //       console.log("Error checking permissions:", error);
// //     }
// //   };

// //   const getMedia = () => {
// //     setVideo(false);
// //     setAudio(false);
// //     connectToSocketServer();
// //   };

// //   const getUserMedia = async () => {
// //     if (video || audio) {
// //       try {
// //         const stream = await navigator.mediaDevices.getUserMedia({
// //           video: video && videoAvailable,
// //           audio: audio && audioAvailable,
// //         });
        
// //         if (window.localStream) {
// //           window.localStream.getTracks().forEach((track) => track.stop());
// //         }

// //         window.localStream = stream;
// //         if (localVideoref.current) {
// //           localVideoref.current.srcObject = stream;
// //         }

// //         updatePeerConnections(stream);
// //       } catch (e) {
// //         console.log("Error getting user media:", e);
// //       }
// //     } else {
// //       if (window.localStream) {
// //         window.localStream.getTracks().forEach((track) => track.stop());
// //       }
      
// //       const blackStream = createBlackSilenceStream();
// //       window.localStream = blackStream;
// //       if (localVideoref.current) {
// //         localVideoref.current.srcObject = blackStream;
// //       }
      
// //       updatePeerConnections(blackStream);
// //     }
// //   };

// //   const getDisplayMedia = async () => {
// //     if (screen) {
// //       try {
// //         const stream = await navigator.mediaDevices.getDisplayMedia({
// //           video: true,
// //           audio: true,
// //         });

// //         if (window.localStream) {
// //           window.localStream.getTracks().forEach((track) => track.stop());
// //         }

// //         window.localStream = stream;
// //         if (localVideoref.current) {
// //           localVideoref.current.srcObject = stream;
// //         }

// //         stream.getVideoTracks()[0].onended = () => {
// //           setScreen(false);
// //           getUserMedia();
// //         };

// //         updatePeerConnections(stream);
// //       } catch (e) {
// //         console.log("Error getting display media:", e);
// //         setScreen(false);
// //       }
// //     }
// //   };

// //   const updatePeerConnections = (stream) => {
// //     for (let id in connections) {
// //       if (id === socketIdRef.current) continue;

// //       const senders = connections[id].getSenders();
// //       senders.forEach((sender) => connections[id].removeTrack(sender));

// //       stream.getTracks().forEach((track) => {
// //         connections[id].addTrack(track, stream);
// //       });

// //       connections[id]
// //         .createOffer()
// //         .then((description) => {
// //           return connections[id].setLocalDescription(description);
// //         })
// //         .then(() => {
// //           socketRef.current.emit(
// //             "signal",
// //             id,
// //             JSON.stringify({ sdp: connections[id].localDescription })
// //           );
// //         })
// //         .catch((e) => console.log(e));
// //     }
// //   };

// //   const createBlackSilenceStream = () => {
// //     const canvas = document.createElement("canvas");
// //     canvas.width = 640;
// //     canvas.height = 480;
// //     const ctx = canvas.getContext("2d");
// //     ctx.fillRect(0, 0, 640, 480);
    
// //     const audioContext = new AudioContext();
// //     const oscillator = audioContext.createOscillator();
// //     const dst = oscillator.connect(audioContext.createMediaStreamDestination());
// //     oscillator.start();
    
// //     const videoTrack = canvas.captureStream().getVideoTracks()[0];
// //     const audioTrack = dst.stream.getAudioTracks()[0];
    
// //     videoTrack.enabled = false;
// //     audioTrack.enabled = false;
    
// //     return new MediaStream([videoTrack, audioTrack]);
// //   };

// //   const connectToSocketServer = () => {
// //     socketRef.current = io.connect(server_url, { secure: false });

// //     socketRef.current.on("signal", gotMessageFromServer);

// //     socketRef.current.on("connect", () => {
// //       socketRef.current.emit("join-call", window.location.href);
// //       socketIdRef.current = socketRef.current.id;

// //       socketRef.current.on("chat-message", addMessage);

// //       socketRef.current.on("user-left", (id) => {
// //         setVideos((videos) => videos.filter((video) => video.socketId !== id));
// //         setPinnedVideos((pinned) => pinned.filter((pinnedId) => pinnedId !== id));
// //         if (connections[id]) {
// //           connections[id].close();
// //           delete connections[id];
// //         }
// //       });

// //       socketRef.current.on("user-joined", (id, clients) => {
// //         clients.forEach((socketListId) => {
// //           connections[socketListId] = new RTCPeerConnection(peerConfigConnections);

// //           connections[socketListId].onicecandidate = function (event) {
// //             if (event.candidate != null) {
// //               socketRef.current.emit(
// //                 "signal",
// //                 socketListId,
// //                 JSON.stringify({ ice: event.candidate })
// //               );
// //             }
// //           };

// //           connections[socketListId].ontrack = (event) => {
// //             const [stream] = event.streams;
            
// //             setVideos((prevVideos) => {
// //               const existingIndex = prevVideos.findIndex(
// //                 (v) => v.socketId === socketListId
// //               );

// //               if (existingIndex !== -1) {
// //                 const updated = [...prevVideos];
// //                 updated[existingIndex] = {
// //                   ...updated[existingIndex],
// //                   stream: stream,
// //                 };
// //                 videoRef.current = updated;
// //                 return updated;
// //               } else {
// //                 const newVideo = {
// //                   socketId: socketListId,
// //                   stream: stream,
// //                 };
// //                 const updated = [...prevVideos, newVideo];
// //                 videoRef.current = updated;
// //                 return updated;
// //               }
// //             });
// //           };

// //           if (window.localStream) {
// //             window.localStream.getTracks().forEach((track) => {
// //               connections[socketListId].addTrack(track, window.localStream);
// //             });
// //           } else {
// //             const blackStream = createBlackSilenceStream();
// //             window.localStream = blackStream;
// //             blackStream.getTracks().forEach((track) => {
// //               connections[socketListId].addTrack(track, window.localStream);
// //             });
// //           }
// //         });

// //         if (id === socketIdRef.current) {
// //           for (let id2 in connections) {
// //             if (id2 === socketIdRef.current) continue;

// //             connections[id2]
// //               .createOffer()
// //               .then((description) => {
// //                 return connections[id2].setLocalDescription(description);
// //               })
// //               .then(() => {
// //                 socketRef.current.emit(
// //                   "signal",
// //                   id2,
// //                   JSON.stringify({ sdp: connections[id2].localDescription })
// //                 );
// //               })
// //               .catch((e) => console.log(e));
// //           }
// //         }
// //       });
// //     });
// //   };

// //   const gotMessageFromServer = (fromId, message) => {
// //     const signal = JSON.parse(message);

// //     if (fromId !== socketIdRef.current) {
// //       if (signal.sdp) {
// //         connections[fromId]
// //           .setRemoteDescription(new RTCSessionDescription(signal.sdp))
// //           .then(() => {
// //             if (signal.sdp.type === "offer") {
// //               connections[fromId]
// //                 .createAnswer()
// //                 .then((description) => {
// //                   return connections[fromId].setLocalDescription(description);
// //                 })
// //                 .then(() => {
// //                   socketRef.current.emit(
// //                     "signal",
// //                     fromId,
// //                     JSON.stringify({
// //                       sdp: connections[fromId].localDescription,
// //                     })
// //                   );
// //                 })
// //                 .catch((e) => console.log(e));
// //             }
// //           })
// //           .catch((e) => console.log(e));
// //       }

// //       if (signal.ice) {
// //         connections[fromId]
// //           .addIceCandidate(new RTCIceCandidate(signal.ice))
// //           .catch((e) => console.log(e));
// //       }
// //     }
// //   };

// //   // Use useCallback to memoize functions
// //   const handleVideoDoubleClick = useCallback((socketId, videoElement) => {
// //     if (!document.fullscreenElement) {
// //       enterFullscreen(socketId, videoElement);
// //     } else {
// //       exitFullscreen();
// //     }
// //   }, []);

// //   const enterFullscreen = useCallback((socketId, element) => {
// //     const container = element.parentElement;
    
// //     if (container.requestFullscreen) {
// //       container.requestFullscreen();
// //     } else if (container.webkitRequestFullscreen) {
// //       container.webkitRequestFullscreen();
// //     } else if (container.mozRequestFullScreen) {
// //       container.mozRequestFullScreen();
// //     } else if (container.msRequestFullscreen) {
// //       container.msRequestFullscreen();
// //     }
    
// //     setFullscreenVideo(socketId);
// //   }, []);

// //   const exitFullscreen = useCallback(() => {
// //     if (document.exitFullscreen) {
// //       document.exitFullscreen();
// //     } else if (document.webkitExitFullscreen) {
// //       document.webkitExitFullscreen();
// //     } else if (document.mozCancelFullScreen) {
// //       document.mozCancelFullScreen();
// //     } else if (document.msExitFullscreen) {
// //       document.msExitFullscreen();
// //     }
    
// //     setFullscreenVideo(null);
// //   }, []);

// //   const togglePin = useCallback((socketId) => {
// //     setPinnedVideos((prevPinned) => {
// //       if (prevPinned.includes(socketId)) {
// //         return prevPinned.filter((id) => id !== socketId);
// //       } else {
// //         return [...prevPinned, socketId];
// //       }
// //     });
// //   }, []);

// //   const handleVideo = useCallback(() => {
// //     setVideo((prev) => !prev);
// //   }, []);

// //   const handleAudio = useCallback(() => {
// //     setAudio((prev) => !prev);
// //   }, []);

// //   const handleScreen = useCallback(() => {
// //     setScreen((prev) => {
// //       if (!prev) {
// //         setVideo(false);
// //         setAudio(false);
// //       }
// //       return !prev;
// //     });
// //   }, []);

// //   useEffect(() => {
// //     if (!askForUsername && socketRef.current) {
// //       getUserMedia();
// //     }
// //   }, [video, audio]);

// //   useEffect(() => {
// //     if (screen) {
// //       getDisplayMedia();
// //     } else if (!askForUsername) {
// //       getUserMedia();
// //     }
// //   }, [screen]);

// //   const handleEndCall = useCallback(() => {
// //     try {
// //       if (window.localStream) {
// //         window.localStream.getTracks().forEach((track) => track.stop());
// //       }
      
// //       for (let id in connections) {
// //         connections[id].close();
// //       }
      
// //       if (socketRef.current) {
// //         socketRef.current.disconnect();
// //       }
// //     } catch (e) {
// //       console.log(e);
// //     }
// //     routeTo("/home");
// //   }, [routeTo]);

// //   const addMessage = useCallback((data, sender, socketIdSender) => {
// //     setMessages((prevMessages) => [
// //       ...prevMessages,
// //       { sender: sender, data: data },
// //     ]);
// //     if (socketIdSender !== socketIdRef.current) {
// //       setNewMessages((prev) => prev + 1);
// //     }
// //   }, []);

// //   const sendMessage = useCallback(() => {
// //     if (message.trim() && socketRef.current) {
// //       socketRef.current.emit("chat-message", message, username);
// //       setMessage("");
// //     }
// //   }, [message, username]);

// //   const handleKeyPress = useCallback((e) => {
// //     if (e.key === "Enter" && !e.shiftKey) {
// //       e.preventDefault();
// //       sendMessage();
// //     }
// //   }, [sendMessage]);

// //   const connect = useCallback(() => {
// //     if (username.trim()) {
// //       setIsConnecting(true);
// //       setAskForUsername(false);
// //       getMedia();
// //     }
// //   }, [username]);

// //   const toggleChat = useCallback(() => {
// //     setModal((prev) => {
// //       if (!prev) {
// //         setNewMessages(0);
// //       }
// //       return !prev;
// //     });
// //   }, []);

// //   const sortedVideos = React.useMemo(() => {
// //     return [...videos].sort((a, b) => {
// //       const aIsPinned = pinnedVideos.includes(a.socketId);
// //       const bIsPinned = pinnedVideos.includes(b.socketId);
// //       return bIsPinned - aIsPinned;
// //     });
// //   }, [videos, pinnedVideos]);

// //   const handleLocalDoubleClick = useCallback((e) => {
// //     handleVideoDoubleClick("local", e.target);
// //   }, [handleVideoDoubleClick]);

// //   const handleLocalPinToggle = useCallback(() => {
// //     togglePin("local");
// //   }, [togglePin]);

// //   return (
// //     <div className={styles.mainContainer}>
// //       {askForUsername ? (
// //         <div className={styles.lobbyContainer}>
// //           <div className={styles.lobbyCard}>
// //             <h1 className={styles.lobbyTitle}>Join Video Conference</h1>
// //             <p className={styles.lobbySubtitle}>Enter your name to get started</p>
            
// //             <div className={styles.previewContainer}>
// //               <video
// //                 ref={localVideoref}
// //                 autoPlay
// //                 muted
// //                 className={styles.previewVideo}
// //               ></video>
// //               <div className={styles.previewOverlay}>
// //                 <Avatar className={styles.previewAvatar}>
// //                   {username.charAt(0).toUpperCase() || "?"}
// //                 </Avatar>
// //               </div>
// //             </div>

// //             <TextField
// //               fullWidth
// //               id="username-input"
// //               label="Your Name"
// //               value={username}
// //               onChange={(e) => setUsername(e.target.value)}
// //               variant="outlined"
// //               className={styles.usernameInput}
// //               onKeyPress={(e) => e.key === "Enter" && connect()}
// //               autoFocus
// //             />
            
// //             <Button
// //               fullWidth
// //               variant="contained"
// //               onClick={connect}
// //               disabled={!username.trim() || isConnecting}
// //               className={styles.joinButton}
// //               size="large"
// //             >
// //               {isConnecting ? "Joining..." : "Join Meeting"}
// //             </Button>

// //             <div className={styles.permissionInfo}>
// //               <p>Camera: {videoAvailable ? "✓ Available" : "✗ Not available"}</p>
// //               <p>Microphone: {audioAvailable ? "✓ Available" : "✗ Not available"}</p>
// //             </div>
// //           </div>
// //         </div>
// //       ) : (
// //         <div className={styles.meetVideoContainer}>
// //           {showModal && (
// //             <div className={styles.chatRoom}>
// //               <div className={styles.chatContainer}>
// //                 <div className={styles.chatHeader}>
// //                   <h2>Chat</h2>
// //                   <IconButton onClick={toggleChat} size="small">
// //                     <CloseIcon />
// //                   </IconButton>
// //                 </div>

// //                 <div className={styles.chattingDisplay}>
// //                   {messages.length > 0 ? (
// //                     messages.map((item, index) => (
// //                       <ChatMessage
// //                         key={index}
// //                         item={item}
// //                         isOwnMessage={item.sender === username}
// //                       />
// //                     ))
// //                   ) : (
// //                     <div className={styles.noMessages}>
// //                       <p>No messages yet</p>
// //                       <p>Start the conversation!</p>
// //                     </div>
// //                   )}
// //                 </div>

// //                 <div className={styles.chattingArea}>
// //                   <TextField
// //                     fullWidth
// //                     value={message}
// //                     onChange={(e) => setMessage(e.target.value)}
// //                     onKeyPress={handleKeyPress}
// //                     placeholder="Type a message..."
// //                     variant="outlined"
// //                     size="small"
// //                   />
// //                   <IconButton
// //                     onClick={sendMessage}
// //                     color="primary"
// //                     disabled={!message.trim()}
// //                   >
// //                     <SendIcon />
// //                   </IconButton>
// //                 </div>
// //               </div>
// //             </div>
// //           )}

// //           <div className={styles.videoGrid}>
// //             <div 
// //               className={`${styles.localVideoWrapper} ${
// //                 pinnedVideos.includes("local") ? styles.pinnedVideo : ""
// //               }`}
// //             >
// //               <video
// //                 className={styles.localVideo}
// //                 ref={localVideoref}
// //                 autoPlay
// //                 muted
// //                 playsInline
// //                 onDoubleClick={handleLocalDoubleClick}
// //               />
// //               <div className={styles.videoLabel}>
// //                 You {screen && "(Sharing Screen)"}
// //                 {pinnedVideos.includes("local") && " - Pinned"}
// //               </div>
// //               <div className={styles.videoControls}>
// //                 <IconButton
// //                   size="small"
// //                   className={`${styles.pinButton} ${
// //                     pinnedVideos.includes("local") ? styles.pinned : ""
// //                   }`}
// //                   onClick={handleLocalPinToggle}
// //                 >
// //                   <PushPinIcon fontSize="small" />
// //                 </IconButton>
// //               </div>
// //             </div>

// //             {sortedVideos.map((video) => (
// //               <RemoteVideoWrapper
// //                 key={video.socketId}
// //                 video={video}
// //                 isPinned={pinnedVideos.includes(video.socketId)}
// //                 onTogglePin={() => togglePin(video.socketId)}
// //                 onDoubleClick={() => {
// //                   const videoElement = document.querySelector(
// //                     `[data-socket-id="${video.socketId}"]`
// //                   );
// //                   if (videoElement) {
// //                     handleVideoDoubleClick(video.socketId, videoElement);
// //                   }
// //                 }}
// //               />
// //             ))}
// //           </div>

// //           <div className={styles.controlsContainer}>
// //             <div className={styles.buttonContainers}>
// //               <IconButton
// //                 onClick={handleVideo}
// //                 className={`${styles.controlButton} ${!video ? styles.buttonOff : ""}`}
// //               >
// //                 {video ? <VideocamIcon /> : <VideocamOffIcon />}
// //               </IconButton>

// //               <IconButton
// //                 onClick={handleAudio}
// //                 className={`${styles.controlButton} ${!audio ? styles.buttonOff : ""}`}
// //               >
// //                 {audio ? <MicIcon /> : <MicOffIcon />}
// //               </IconButton>

// //               {screenAvailable && (
// //                 <IconButton
// //                   onClick={handleScreen}
// //                   className={`${styles.controlButton} ${screen ? styles.buttonActive : ""}`}
// //                 >
// //                   {screen ? <StopScreenShareIcon /> : <ScreenShareIcon />}
// //                 </IconButton>
// //               )}

// //               <IconButton onClick={handleEndCall} className={styles.endCallButton}>
// //                 <CallEndIcon />
// //               </IconButton>

// //               <Badge badgeContent={newMessages} color="error">
// //                 <IconButton onClick={toggleChat} className={styles.controlButton}>
// //                   <ChatIcon />
// //                 </IconButton>
// //               </Badge>
// //             </div>
// //           </div>
// //         </div>
// //       )}
// //     </div>
// //   );
// // }

// // // working with pin and zoom
// // // import React, { useEffect, useRef, useState } from "react";
// // // import { useNavigate } from "react-router-dom";
// // // import io from "socket.io-client";
// // // import { Badge, IconButton, TextField, Button, Avatar } from "@mui/material";
// // // import {
// // //   Videocam as VideocamIcon,
// // //   VideocamOff as VideocamOffIcon,
// // //   CallEnd as CallEndIcon,
// // //   Mic as MicIcon,
// // //   MicOff as MicOffIcon,
// // //   ScreenShare as ScreenShareIcon,
// // //   StopScreenShare as StopScreenShareIcon,
// // //   Chat as ChatIcon,
// // //   Send as SendIcon,
// // //   Close as CloseIcon,
// // //   PushPin as PushPinIcon,
// // //   Fullscreen as FullscreenIcon,
// // //   FullscreenExit as FullscreenExitIcon,
// // // } from "@mui/icons-material";
// // // import styles from "../styles/videoComponent.module.css";
// // // import server from "../environment";

// // // const server_url = server;
// // // let connections = {};

// // // const peerConfigConnections = {
// // //   iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
// // // };

// // // export default function VideoMeetComponent() {
// // //   const socketRef = useRef();
// // //   const socketIdRef = useRef();
// // //   const localVideoref = useRef();
// // //   const fullscreenContainerRef = useRef();

// // //   const [videoAvailable, setVideoAvailable] = useState(true);
// // //   const [audioAvailable, setAudioAvailable] = useState(true);
// // //   const [video, setVideo] = useState(false);
// // //   const [audio, setAudio] = useState(false);
// // //   const [screen, setScreen] = useState(false);
// // //   const [showModal, setModal] = useState(false);
// // //   const [screenAvailable, setScreenAvailable] = useState(false);
// // //   const [messages, setMessages] = useState([]);
// // //   const [message, setMessage] = useState("");
// // //   const [newMessages, setNewMessages] = useState(0);
// // //   const [askForUsername, setAskForUsername] = useState(true);
// // //   const [username, setUsername] = useState("");
// // //   const videoRef = useRef([]);
// // //   const [videos, setVideos] = useState([]);
// // //   const [isConnecting, setIsConnecting] = useState(false);
  
// // //   // New states for fullscreen and pin
// // //   const [pinnedVideos, setPinnedVideos] = useState([]);
// // //   const [isFullscreen, setIsFullscreen] = useState(false);
// // //   const [fullscreenVideo, setFullscreenVideo] = useState(null);

// // //   const routeTo = useNavigate();

// // //   useEffect(() => {
// // //     checkPermissions();
    
// // //     // Listen for fullscreen changes
// // //     const handleFullscreenChange = () => {
// // //       setIsFullscreen(!!document.fullscreenElement);
// // //       if (!document.fullscreenElement) {
// // //         setFullscreenVideo(null);
// // //       }
// // //     };

// // //     document.addEventListener("fullscreenchange", handleFullscreenChange);
// // //     document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
// // //     document.addEventListener("mozfullscreenchange", handleFullscreenChange);
// // //     document.addEventListener("MSFullscreenChange", handleFullscreenChange);

// // //     return () => {
// // //       document.removeEventListener("fullscreenchange", handleFullscreenChange);
// // //       document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
// // //       document.removeEventListener("mozfullscreenchange", handleFullscreenChange);
// // //       document.removeEventListener("MSFullscreenChange", handleFullscreenChange);
// // //     };
// // //   }, []);

// // //   const checkPermissions = async () => {
// // //     try {
// // //       try {
// // //         await navigator.mediaDevices.getUserMedia({ video: true });
// // //         setVideoAvailable(true);
// // //       } catch (e) {
// // //         console.log("Video permission denied");
// // //         setVideoAvailable(false);
// // //       }

// // //       try {
// // //         await navigator.mediaDevices.getUserMedia({ audio: true });
// // //         setAudioAvailable(true);
// // //       } catch (e) {
// // //         console.log("Audio permission denied");
// // //         setAudioAvailable(false);
// // //       }

// // //       if (navigator.mediaDevices.getDisplayMedia) {
// // //         setScreenAvailable(true);
// // //       }
// // //     } catch (error) {
// // //       console.log("Error checking permissions:", error);
// // //     }
// // //   };

// // //   const getMedia = () => {
// // //     setVideo(false);
// // //     setAudio(false);
// // //     connectToSocketServer();
// // //   };

// // //   const getUserMedia = async () => {
// // //     if (video || audio) {
// // //       try {
// // //         const stream = await navigator.mediaDevices.getUserMedia({
// // //           video: video && videoAvailable,
// // //           audio: audio && audioAvailable,
// // //         });
        
// // //         if (window.localStream) {
// // //           window.localStream.getTracks().forEach((track) => track.stop());
// // //         }

// // //         window.localStream = stream;
// // //         if (localVideoref.current) {
// // //           localVideoref.current.srcObject = stream;
// // //         }

// // //         updatePeerConnections(stream);
// // //       } catch (e) {
// // //         console.log("Error getting user media:", e);
// // //       }
// // //     } else {
// // //       if (window.localStream) {
// // //         window.localStream.getTracks().forEach((track) => track.stop());
// // //       }
      
// // //       const blackStream = createBlackSilenceStream();
// // //       window.localStream = blackStream;
// // //       if (localVideoref.current) {
// // //         localVideoref.current.srcObject = blackStream;
// // //       }
      
// // //       updatePeerConnections(blackStream);
// // //     }
// // //   };

// // //   const getDisplayMedia = async () => {
// // //     if (screen) {
// // //       try {
// // //         const stream = await navigator.mediaDevices.getDisplayMedia({
// // //           video: true,
// // //           audio: true,
// // //         });

// // //         if (window.localStream) {
// // //           window.localStream.getTracks().forEach((track) => track.stop());
// // //         }

// // //         window.localStream = stream;
// // //         if (localVideoref.current) {
// // //           localVideoref.current.srcObject = stream;
// // //         }

// // //         stream.getVideoTracks()[0].onended = () => {
// // //           setScreen(false);
// // //           getUserMedia();
// // //         };

// // //         updatePeerConnections(stream);
// // //       } catch (e) {
// // //         console.log("Error getting display media:", e);
// // //         setScreen(false);
// // //       }
// // //     }
// // //   };

// // //   const updatePeerConnections = (stream) => {
// // //     for (let id in connections) {
// // //       if (id === socketIdRef.current) continue;

// // //       const senders = connections[id].getSenders();
// // //       senders.forEach((sender) => connections[id].removeTrack(sender));

// // //       stream.getTracks().forEach((track) => {
// // //         connections[id].addTrack(track, stream);
// // //       });

// // //       connections[id]
// // //         .createOffer()
// // //         .then((description) => {
// // //           return connections[id].setLocalDescription(description);
// // //         })
// // //         .then(() => {
// // //           socketRef.current.emit(
// // //             "signal",
// // //             id,
// // //             JSON.stringify({ sdp: connections[id].localDescription })
// // //           );
// // //         })
// // //         .catch((e) => console.log(e));
// // //     }
// // //   };

// // //   const createBlackSilenceStream = () => {
// // //     const canvas = document.createElement("canvas");
// // //     canvas.width = 640;
// // //     canvas.height = 480;
// // //     const ctx = canvas.getContext("2d");
// // //     ctx.fillRect(0, 0, 640, 480);
    
// // //     const audioContext = new AudioContext();
// // //     const oscillator = audioContext.createOscillator();
// // //     const dst = oscillator.connect(audioContext.createMediaStreamDestination());
// // //     oscillator.start();
    
// // //     const videoTrack = canvas.captureStream().getVideoTracks()[0];
// // //     const audioTrack = dst.stream.getAudioTracks()[0];
    
// // //     videoTrack.enabled = false;
// // //     audioTrack.enabled = false;
    
// // //     return new MediaStream([videoTrack, audioTrack]);
// // //   };

// // //   const connectToSocketServer = () => {
// // //     socketRef.current = io.connect(server_url, { secure: false });

// // //     socketRef.current.on("signal", gotMessageFromServer);

// // //     socketRef.current.on("connect", () => {
// // //       socketRef.current.emit("join-call", window.location.href);
// // //       socketIdRef.current = socketRef.current.id;

// // //       socketRef.current.on("chat-message", addMessage);

// // //       socketRef.current.on("user-left", (id) => {
// // //         setVideos((videos) => videos.filter((video) => video.socketId !== id));
// // //         setPinnedVideos((pinned) => pinned.filter((pinnedId) => pinnedId !== id));
// // //         if (connections[id]) {
// // //           connections[id].close();
// // //           delete connections[id];
// // //         }
// // //       });

// // //       socketRef.current.on("user-joined", (id, clients) => {
// // //         clients.forEach((socketListId) => {
// // //           connections[socketListId] = new RTCPeerConnection(peerConfigConnections);

// // //           connections[socketListId].onicecandidate = function (event) {
// // //             if (event.candidate != null) {
// // //               socketRef.current.emit(
// // //                 "signal",
// // //                 socketListId,
// // //                 JSON.stringify({ ice: event.candidate })
// // //               );
// // //             }
// // //           };

// // //           connections[socketListId].ontrack = (event) => {
// // //             const [stream] = event.streams;
            
// // //             setVideos((prevVideos) => {
// // //               const existingIndex = prevVideos.findIndex(
// // //                 (v) => v.socketId === socketListId
// // //               );

// // //               if (existingIndex !== -1) {
// // //                 const updated = [...prevVideos];
// // //                 updated[existingIndex] = {
// // //                   ...updated[existingIndex],
// // //                   stream: stream,
// // //                 };
// // //                 videoRef.current = updated;
// // //                 return updated;
// // //               } else {
// // //                 const newVideo = {
// // //                   socketId: socketListId,
// // //                   stream: stream,
// // //                 };
// // //                 const updated = [...prevVideos, newVideo];
// // //                 videoRef.current = updated;
// // //                 return updated;
// // //               }
// // //             });
// // //           };

// // //           if (window.localStream) {
// // //             window.localStream.getTracks().forEach((track) => {
// // //               connections[socketListId].addTrack(track, window.localStream);
// // //             });
// // //           } else {
// // //             const blackStream = createBlackSilenceStream();
// // //             window.localStream = blackStream;
// // //             blackStream.getTracks().forEach((track) => {
// // //               connections[socketListId].addTrack(track, window.localStream);
// // //             });
// // //           }
// // //         });

// // //         if (id === socketIdRef.current) {
// // //           for (let id2 in connections) {
// // //             if (id2 === socketIdRef.current) continue;

// // //             connections[id2]
// // //               .createOffer()
// // //               .then((description) => {
// // //                 return connections[id2].setLocalDescription(description);
// // //               })
// // //               .then(() => {
// // //                 socketRef.current.emit(
// // //                   "signal",
// // //                   id2,
// // //                   JSON.stringify({ sdp: connections[id2].localDescription })
// // //                 );
// // //               })
// // //               .catch((e) => console.log(e));
// // //           }
// // //         }
// // //       });
// // //     });
// // //   };

// // //   const gotMessageFromServer = (fromId, message) => {
// // //     const signal = JSON.parse(message);

// // //     if (fromId !== socketIdRef.current) {
// // //       if (signal.sdp) {
// // //         connections[fromId]
// // //           .setRemoteDescription(new RTCSessionDescription(signal.sdp))
// // //           .then(() => {
// // //             if (signal.sdp.type === "offer") {
// // //               connections[fromId]
// // //                 .createAnswer()
// // //                 .then((description) => {
// // //                   return connections[fromId].setLocalDescription(description);
// // //                 })
// // //                 .then(() => {
// // //                   socketRef.current.emit(
// // //                     "signal",
// // //                     fromId,
// // //                     JSON.stringify({
// // //                       sdp: connections[fromId].localDescription,
// // //                     })
// // //                   );
// // //                 })
// // //                 .catch((e) => console.log(e));
// // //             }
// // //           })
// // //           .catch((e) => console.log(e));
// // //       }

// // //       if (signal.ice) {
// // //         connections[fromId]
// // //           .addIceCandidate(new RTCIceCandidate(signal.ice))
// // //           .catch((e) => console.log(e));
// // //       }
// // //     }
// // //   };

// // //   // NEW: Handle double-click for fullscreen
// // //   const handleVideoDoubleClick = (socketId, videoElement) => {
// // //     if (!document.fullscreenElement) {
// // //       enterFullscreen(socketId, videoElement);
// // //     } else {
// // //       exitFullscreen();
// // //     }
// // //   };

// // //   // NEW: Enter fullscreen mode
// // //   const enterFullscreen = (socketId, element) => {
// // //     const container = element.parentElement;
    
// // //     if (container.requestFullscreen) {
// // //       container.requestFullscreen();
// // //     } else if (container.webkitRequestFullscreen) {
// // //       container.webkitRequestFullscreen();
// // //     } else if (container.mozRequestFullScreen) {
// // //       container.mozRequestFullScreen();
// // //     } else if (container.msRequestFullscreen) {
// // //       container.msRequestFullscreen();
// // //     }
    
// // //     setFullscreenVideo(socketId);
// // //   };

// // //   // NEW: Exit fullscreen mode
// // //   const exitFullscreen = () => {
// // //     if (document.exitFullscreen) {
// // //       document.exitFullscreen();
// // //     } else if (document.webkitExitFullscreen) {
// // //       document.webkitExitFullscreen();
// // //     } else if (document.mozCancelFullScreen) {
// // //       document.mozCancelFullScreen();
// // //     } else if (document.msExitFullscreen) {
// // //       document.msExitFullscreen();
// // //     }
    
// // //     setFullscreenVideo(null);
// // //   };

// // //   // NEW: Toggle pin for a video
// // //   const togglePin = (socketId) => {
// // //     setPinnedVideos((prevPinned) => {
// // //       if (prevPinned.includes(socketId)) {
// // //         return prevPinned.filter((id) => id !== socketId);
// // //       } else {
// // //         return [...prevPinned, socketId];
// // //       }
// // //     });
// // //   };

// // //   const handleVideo = () => {
// // //     setVideo(!video);
// // //   };

// // //   const handleAudio = () => {
// // //     setAudio(!audio);
// // //   };

// // //   const handleScreen = () => {
// // //     if (!screen) {
// // //       setVideo(false);
// // //       setAudio(false);
// // //     }
// // //     setScreen(!screen);
// // //   };

// // //   useEffect(() => {
// // //     if (!askForUsername && socketRef.current) {
// // //       getUserMedia();
// // //     }
// // //   }, [video, audio]);

// // //   useEffect(() => {
// // //     if (screen) {
// // //       getDisplayMedia();
// // //     } else if (!askForUsername) {
// // //       getUserMedia();
// // //     }
// // //   }, [screen]);

// // //   const handleEndCall = () => {
// // //     try {
// // //       if (window.localStream) {
// // //         window.localStream.getTracks().forEach((track) => track.stop());
// // //       }
      
// // //       for (let id in connections) {
// // //         connections[id].close();
// // //       }
      
// // //       if (socketRef.current) {
// // //         socketRef.current.disconnect();
// // //       }
// // //     } catch (e) {
// // //       console.log(e);
// // //     }
// // //     routeTo("/home");
// // //   };

// // //   const addMessage = (data, sender, socketIdSender) => {
// // //     setMessages((prevMessages) => [
// // //       ...prevMessages,
// // //       { sender: sender, data: data },
// // //     ]);
// // //     if (socketIdSender !== socketIdRef.current) {
// // //       setNewMessages((prev) => prev + 1);
// // //     }
// // //   };

// // //   const sendMessage = () => {
// // //     if (message.trim() && socketRef.current) {
// // //       socketRef.current.emit("chat-message", message, username);
// // //       setMessage("");
// // //     }
// // //   };

// // //   const handleKeyPress = (e) => {
// // //     if (e.key === "Enter" && !e.shiftKey) {
// // //       e.preventDefault();
// // //       sendMessage();
// // //     }
// // //   };

// // //   const connect = () => {
// // //     if (username.trim()) {
// // //       setIsConnecting(true);
// // //       setAskForUsername(false);
// // //       getMedia();
// // //     }
// // //   };

// // //   const toggleChat = () => {
// // //     setModal(!showModal);
// // //     if (!showModal) {
// // //       setNewMessages(0);
// // //     }
// // //   };

// // //   // Sort videos: pinned ones first
// // //   const sortedVideos = [...videos].sort((a, b) => {
// // //     const aIsPinned = pinnedVideos.includes(a.socketId);
// // //     const bIsPinned = pinnedVideos.includes(b.socketId);
// // //     return bIsPinned - aIsPinned;
// // //   });

// // //   return (
// // //     <div className={styles.mainContainer}>
// // //       {askForUsername ? (
// // //         <div className={styles.lobbyContainer}>
// // //           <div className={styles.lobbyCard}>
// // //             <h1 className={styles.lobbyTitle}>Join Video Conference</h1>
// // //             <p className={styles.lobbySubtitle}>Enter your name to get started</p>
            
// // //             <div className={styles.previewContainer}>
// // //               <video
// // //                 ref={localVideoref}
// // //                 autoPlay
// // //                 muted
// // //                 className={styles.previewVideo}
// // //               ></video>
// // //               <div className={styles.previewOverlay}>
// // //                 <Avatar className={styles.previewAvatar}>
// // //                   {username.charAt(0).toUpperCase() || "?"}
// // //                 </Avatar>
// // //               </div>
// // //             </div>

// // //             <TextField
// // //               fullWidth
// // //               id="username-input"
// // //               label="Your Name"
// // //               value={username}
// // //               onChange={(e) => setUsername(e.target.value)}
// // //               variant="outlined"
// // //               className={styles.usernameInput}
// // //               onKeyPress={(e) => e.key === "Enter" && connect()}
// // //               autoFocus
// // //             />
            
// // //             <Button
// // //               fullWidth
// // //               variant="contained"
// // //               onClick={connect}
// // //               disabled={!username.trim() || isConnecting}
// // //               className={styles.joinButton}
// // //               size="large"
// // //             >
// // //               {isConnecting ? "Joining..." : "Join Meeting"}
// // //             </Button>

// // //             <div className={styles.permissionInfo}>
// // //               <p>Camera: {videoAvailable ? "✓ Available" : "✗ Not available"}</p>
// // //               <p>Microphone: {audioAvailable ? "✓ Available" : "✗ Not available"}</p>
// // //             </div>
// // //           </div>
// // //         </div>
// // //       ) : (
// // //         <div className={styles.meetVideoContainer}>
// // //           {showModal && (
// // //             <div className={styles.chatRoom}>
// // //               <div className={styles.chatContainer}>
// // //                 <div className={styles.chatHeader}>
// // //                   <h2>Chat</h2>
// // //                   <IconButton onClick={toggleChat} size="small">
// // //                     <CloseIcon />
// // //                   </IconButton>
// // //                 </div>

// // //                 <div className={styles.chattingDisplay}>
// // //                   {messages.length > 0 ? (
// // //                     messages.map((item, index) => (
// // //                       <div
// // //                         key={index}
// // //                         className={`${styles.messageItem} ${
// // //                           item.sender === username ? styles.myMessage : styles.otherMessage
// // //                         }`}
// // //                       >
// // //                         <p className={styles.messageSender}>{item.sender}</p>
// // //                         <p className={styles.messageData}>{item.data}</p>
// // //                       </div>
// // //                     ))
// // //                   ) : (
// // //                     <div className={styles.noMessages}>
// // //                       <p>No messages yet</p>
// // //                       <p>Start the conversation!</p>
// // //                     </div>
// // //                   )}
// // //                 </div>

// // //                 <div className={styles.chattingArea}>
// // //                   <TextField
// // //                     fullWidth
// // //                     value={message}
// // //                     onChange={(e) => setMessage(e.target.value)}
// // //                     onKeyPress={handleKeyPress}
// // //                     placeholder="Type a message..."
// // //                     variant="outlined"
// // //                     size="small"
// // //                   />
// // //                   <IconButton
// // //                     onClick={sendMessage}
// // //                     color="primary"
// // //                     disabled={!message.trim()}
// // //                   >
// // //                     <SendIcon />
// // //                   </IconButton>
// // //                 </div>
// // //               </div>
// // //             </div>
// // //           )}

// // //           <div className={styles.videoGrid}>
// // //             {/* Local Video */}
// // //             <div 
// // //               className={`${styles.localVideoWrapper} ${
// // //                 pinnedVideos.includes("local") ? styles.pinnedVideo : ""
// // //               }`}
// // //             >
// // //               <video
// // //                 className={styles.localVideo}
// // //                 ref={localVideoref}
// // //                 autoPlay
// // //                 muted
// // //                 playsInline
// // //                 onDoubleClick={(e) => handleVideoDoubleClick("local", e.target)}
// // //               ></video>
// // //               <div className={styles.videoLabel}>
// // //                 You {screen && "(Sharing Screen)"}
// // //                 {pinnedVideos.includes("local") && " - Pinned"}
// // //               </div>
// // //               <div className={styles.videoControls}>
// // //                 <IconButton
// // //                   size="small"
// // //                   className={`${styles.pinButton} ${
// // //                     pinnedVideos.includes("local") ? styles.pinned : ""
// // //                   }`}
// // //                   onClick={() => togglePin("local")}
// // //                 >
// // //                   <PushPinIcon fontSize="small" />
// // //                 </IconButton>
// // //               </div>
// // //             </div>

// // //             {/* Remote Videos */}
// // //             {sortedVideos.map((video) => (
// // //               <div
// // //                 key={video.socketId}
// // //                 className={`${styles.remoteVideoWrapper} ${
// // //                   pinnedVideos.includes(video.socketId) ? styles.pinnedVideo : ""
// // //                 }`}
// // //               >
// // //                 <video
// // //                   ref={(ref) => {
// // //                     if (ref && video.stream) {
// // //                       ref.srcObject = video.stream;
// // //                     }
// // //                   }}
// // //                   autoPlay
// // //                   playsInline
// // //                   className={styles.remoteVideo}
// // //                   onDoubleClick={(e) =>
// // //                     handleVideoDoubleClick(video.socketId, e.target)
// // //                   }
// // //                 ></video>
// // //                 <div className={styles.videoLabel}>
// // //                   Participant
// // //                   {pinnedVideos.includes(video.socketId) && " - Pinned"}
// // //                 </div>
// // //                 <div className={styles.videoControls}>
// // //                   <IconButton
// // //                     size="small"
// // //                     className={`${styles.pinButton} ${
// // //                       pinnedVideos.includes(video.socketId) ? styles.pinned : ""
// // //                     }`}
// // //                     onClick={() => togglePin(video.socketId)}
// // //                   >
// // //                     <PushPinIcon fontSize="small" />
// // //                   </IconButton>
// // //                 </div>
// // //               </div>
// // //             ))}
// // //           </div>

// // //           <div className={styles.controlsContainer}>
// // //             <div className={styles.buttonContainers}>
// // //               <IconButton
// // //                 onClick={handleVideo}
// // //                 className={`${styles.controlButton} ${!video ? styles.buttonOff : ""}`}
// // //               >
// // //                 {video ? <VideocamIcon /> : <VideocamOffIcon />}
// // //               </IconButton>

// // //               <IconButton
// // //                 onClick={handleAudio}
// // //                 className={`${styles.controlButton} ${!audio ? styles.buttonOff : ""}`}
// // //               >
// // //                 {audio ? <MicIcon /> : <MicOffIcon />}
// // //               </IconButton>

// // //               {screenAvailable && (
// // //                 <IconButton
// // //                   onClick={handleScreen}
// // //                   className={`${styles.controlButton} ${screen ? styles.buttonActive : ""}`}
// // //                 >
// // //                   {screen ? <StopScreenShareIcon /> : <ScreenShareIcon />}
// // //                 </IconButton>
// // //               )}

// // //               <IconButton onClick={handleEndCall} className={styles.endCallButton}>
// // //                 <CallEndIcon />
// // //               </IconButton>

// // //               <Badge badgeContent={newMessages} color="error">
// // //                 <IconButton onClick={toggleChat} className={styles.controlButton}>
// // //                   <ChatIcon />
// // //                 </IconButton>
// // //               </Badge>
// // //             </div>
// // //           </div>
// // //         </div>
// // //       )}
// // //     </div>
// // //   );
// // // }

// // // complete code 
// // // import React, { useEffect, useRef, useState } from "react";
// // // import { useNavigate } from "react-router-dom";
// // // import io from "socket.io-client";
// // // import { Badge, IconButton, TextField, Button, Avatar } from "@mui/material";
// // // import {
// // //   Videocam as VideocamIcon,
// // //   VideocamOff as VideocamOffIcon,
// // //   CallEnd as CallEndIcon,
// // //   Mic as MicIcon,
// // //   MicOff as MicOffIcon,
// // //   ScreenShare as ScreenShareIcon,
// // //   StopScreenShare as StopScreenShareIcon,
// // //   Chat as ChatIcon,
// // //   Send as SendIcon,
// // //   Close as CloseIcon,
// // // } from "@mui/icons-material";
// // // import styles from "../styles/videoComponent.module.css";
// // // import server from "../environment";

// // // const server_url = server;
// // // let connections = {};

// // // const peerConfigConnections = {
// // //   iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
// // // };

// // // export default function VideoMeetComponent() {
// // //   const socketRef = useRef();
// // //   const socketIdRef = useRef();
// // //   const localVideoref = useRef();

// // //   const [videoAvailable, setVideoAvailable] = useState(true);
// // //   const [audioAvailable, setAudioAvailable] = useState(true);
// // //   const [video, setVideo] = useState(false); // Start with video OFF
// // //   const [audio, setAudio] = useState(false); // Start with audio OFF
// // //   const [screen, setScreen] = useState(false);
// // //   const [showModal, setModal] = useState(false);
// // //   const [screenAvailable, setScreenAvailable] = useState(false);
// // //   const [messages, setMessages] = useState([]);
// // //   const [message, setMessage] = useState("");
// // //   const [newMessages, setNewMessages] = useState(0);
// // //   const [askForUsername, setAskForUsername] = useState(true);
// // //   const [username, setUsername] = useState("");
// // //   const videoRef = useRef([]);
// // //   const [videos, setVideos] = useState([]);
// // //   const [isConnecting, setIsConnecting] = useState(false);

// // //   const routeTo = useNavigate();

// // //   useEffect(() => {
// // //     checkPermissions();
// // //   }, []);

// // //   const checkPermissions = async () => {
// // //     try {
// // //       // Check video permission
// // //       try {
// // //         await navigator.mediaDevices.getUserMedia({ video: true });
// // //         setVideoAvailable(true);
// // //       } catch (e) {
// // //         console.log("Video permission denied");
// // //         setVideoAvailable(false);
// // //       }

// // //       // Check audio permission
// // //       try {
// // //         await navigator.mediaDevices.getUserMedia({ audio: true });
// // //         setAudioAvailable(true);
// // //       } catch (e) {
// // //         console.log("Audio permission denied");
// // //         setAudioAvailable(false);
// // //       }

// // //       // Check screen share availability
// // //       if (navigator.mediaDevices.getDisplayMedia) {
// // //         setScreenAvailable(true);
// // //       }
// // //     } catch (error) {
// // //       console.log("Error checking permissions:", error);
// // //     }
// // //   };

// // //   const getMedia = () => {
// // //     setVideo(false);
// // //     setAudio(false);
// // //     connectToSocketServer();
// // //   };

// // //   const getUserMedia = async () => {
// // //     if (video || audio) {
// // //       try {
// // //         const stream = await navigator.mediaDevices.getUserMedia({
// // //           video: video && videoAvailable,
// // //           audio: audio && audioAvailable,
// // //         });
        
// // //         // Stop existing tracks
// // //         if (window.localStream) {
// // //           window.localStream.getTracks().forEach((track) => track.stop());
// // //         }

// // //         window.localStream = stream;
// // //         if (localVideoref.current) {
// // //           localVideoref.current.srcObject = stream;
// // //         }

// // //         updatePeerConnections(stream);
// // //       } catch (e) {
// // //         console.log("Error getting user media:", e);
// // //       }
// // //     } else {
// // //       // Turn off camera and mic
// // //       if (window.localStream) {
// // //         window.localStream.getTracks().forEach((track) => track.stop());
// // //       }
      
// // //       const blackStream = createBlackSilenceStream();
// // //       window.localStream = blackStream;
// // //       if (localVideoref.current) {
// // //         localVideoref.current.srcObject = blackStream;
// // //       }
      
// // //       updatePeerConnections(blackStream);
// // //     }
// // //   };

// // //   const getDisplayMedia = async () => {
// // //     if (screen) {
// // //       try {
// // //         const stream = await navigator.mediaDevices.getDisplayMedia({
// // //           video: true,
// // //           audio: true,
// // //         });

// // //         // Stop existing tracks
// // //         if (window.localStream) {
// // //           window.localStream.getTracks().forEach((track) => track.stop());
// // //         }

// // //         window.localStream = stream;
// // //         if (localVideoref.current) {
// // //           localVideoref.current.srcObject = stream;
// // //         }

// // //         // Handle screen share stop
// // //         stream.getVideoTracks()[0].onended = () => {
// // //           setScreen(false);
// // //           getUserMedia();
// // //         };

// // //         updatePeerConnections(stream);
// // //       } catch (e) {
// // //         console.log("Error getting display media:", e);
// // //         setScreen(false);
// // //       }
// // //     }
// // //   };

// // //   const updatePeerConnections = (stream) => {
// // //     for (let id in connections) {
// // //       if (id === socketIdRef.current) continue;

// // //       // Remove old stream
// // //       const senders = connections[id].getSenders();
// // //       senders.forEach((sender) => connections[id].removeTrack(sender));

// // //       // Add new stream
// // //       stream.getTracks().forEach((track) => {
// // //         connections[id].addTrack(track, stream);
// // //       });

// // //       // Create new offer
// // //       connections[id]
// // //         .createOffer()
// // //         .then((description) => {
// // //           return connections[id].setLocalDescription(description);
// // //         })
// // //         .then(() => {
// // //           socketRef.current.emit(
// // //             "signal",
// // //             id,
// // //             JSON.stringify({ sdp: connections[id].localDescription })
// // //           );
// // //         })
// // //         .catch((e) => console.log(e));
// // //     }
// // //   };

// // //   const createBlackSilenceStream = () => {
// // //     const canvas = document.createElement("canvas");
// // //     canvas.width = 640;
// // //     canvas.height = 480;
// // //     const ctx = canvas.getContext("2d");
// // //     ctx.fillRect(0, 0, 640, 480);
    
// // //     const audioContext = new AudioContext();
// // //     const oscillator = audioContext.createOscillator();
// // //     const dst = oscillator.connect(audioContext.createMediaStreamDestination());
// // //     oscillator.start();
    
// // //     const videoTrack = canvas.captureStream().getVideoTracks()[0];
// // //     const audioTrack = dst.stream.getAudioTracks()[0];
    
// // //     videoTrack.enabled = false;
// // //     audioTrack.enabled = false;
    
// // //     return new MediaStream([videoTrack, audioTrack]);
// // //   };

// // //   const connectToSocketServer = () => {
// // //     socketRef.current = io.connect(server_url, { secure: false });

// // //     socketRef.current.on("signal", gotMessageFromServer);

// // //     socketRef.current.on("connect", () => {
// // //       socketRef.current.emit("join-call", window.location.href);
// // //       socketIdRef.current = socketRef.current.id;

// // //       socketRef.current.on("chat-message", addMessage);

// // //       socketRef.current.on("user-left", (id) => {
// // //         setVideos((videos) => videos.filter((video) => video.socketId !== id));
// // //         if (connections[id]) {
// // //           connections[id].close();
// // //           delete connections[id];
// // //         }
// // //       });

// // //       socketRef.current.on("user-joined", (id, clients) => {
// // //         clients.forEach((socketListId) => {
// // //           connections[socketListId] = new RTCPeerConnection(peerConfigConnections);

// // //           connections[socketListId].onicecandidate = function (event) {
// // //             if (event.candidate != null) {
// // //               socketRef.current.emit(
// // //                 "signal",
// // //                 socketListId,
// // //                 JSON.stringify({ ice: event.candidate })
// // //               );
// // //             }
// // //           };

// // //           connections[socketListId].ontrack = (event) => {
// // //             const [stream] = event.streams;
            
// // //             setVideos((prevVideos) => {
// // //               const existingIndex = prevVideos.findIndex(
// // //                 (v) => v.socketId === socketListId
// // //               );

// // //               if (existingIndex !== -1) {
// // //                 const updated = [...prevVideos];
// // //                 updated[existingIndex] = {
// // //                   ...updated[existingIndex],
// // //                   stream: stream,
// // //                 };
// // //                 videoRef.current = updated;
// // //                 return updated;
// // //               } else {
// // //                 const newVideo = {
// // //                   socketId: socketListId,
// // //                   stream: stream,
// // //                 };
// // //                 const updated = [...prevVideos, newVideo];
// // //                 videoRef.current = updated;
// // //                 return updated;
// // //               }
// // //             });
// // //           };

// // //           if (window.localStream) {
// // //             window.localStream.getTracks().forEach((track) => {
// // //               connections[socketListId].addTrack(track, window.localStream);
// // //             });
// // //           } else {
// // //             const blackStream = createBlackSilenceStream();
// // //             window.localStream = blackStream;
// // //             blackStream.getTracks().forEach((track) => {
// // //               connections[socketListId].addTrack(track, window.localStream);
// // //             });
// // //           }
// // //         });

// // //         if (id === socketIdRef.current) {
// // //           for (let id2 in connections) {
// // //             if (id2 === socketIdRef.current) continue;

// // //             connections[id2]
// // //               .createOffer()
// // //               .then((description) => {
// // //                 return connections[id2].setLocalDescription(description);
// // //               })
// // //               .then(() => {
// // //                 socketRef.current.emit(
// // //                   "signal",
// // //                   id2,
// // //                   JSON.stringify({ sdp: connections[id2].localDescription })
// // //                 );
// // //               })
// // //               .catch((e) => console.log(e));
// // //           }
// // //         }
// // //       });
// // //     });
// // //   };

// // //   const gotMessageFromServer = (fromId, message) => {
// // //     const signal = JSON.parse(message);

// // //     if (fromId !== socketIdRef.current) {
// // //       if (signal.sdp) {
// // //         connections[fromId]
// // //           .setRemoteDescription(new RTCSessionDescription(signal.sdp))
// // //           .then(() => {
// // //             if (signal.sdp.type === "offer") {
// // //               connections[fromId]
// // //                 .createAnswer()
// // //                 .then((description) => {
// // //                   return connections[fromId].setLocalDescription(description);
// // //                 })
// // //                 .then(() => {
// // //                   socketRef.current.emit(
// // //                     "signal",
// // //                     fromId,
// // //                     JSON.stringify({
// // //                       sdp: connections[fromId].localDescription,
// // //                     })
// // //                   );
// // //                 })
// // //                 .catch((e) => console.log(e));
// // //             }
// // //           })
// // //           .catch((e) => console.log(e));
// // //       }

// // //       if (signal.ice) {
// // //         connections[fromId]
// // //           .addIceCandidate(new RTCIceCandidate(signal.ice))
// // //           .catch((e) => console.log(e));
// // //       }
// // //     }
// // //   };

// // //   const handleVideo = () => {
// // //     setVideo(!video);
// // //   };

// // //   const handleAudio = () => {
// // //     setAudio(!audio);
// // //   };

// // //   const handleScreen = () => {
// // //     if (!screen) {
// // //       setVideo(false);
// // //       setAudio(false);
// // //     }
// // //     setScreen(!screen);
// // //   };

// // //   useEffect(() => {
// // //     if (!askForUsername && socketRef.current) {
// // //       getUserMedia();
// // //     }
// // //   }, [video, audio]);

// // //   useEffect(() => {
// // //     if (screen) {
// // //       getDisplayMedia();
// // //     } else if (!askForUsername) {
// // //       getUserMedia();
// // //     }
// // //   }, [screen]);

// // //   const handleEndCall = () => {
// // //     try {
// // //       if (window.localStream) {
// // //         window.localStream.getTracks().forEach((track) => track.stop());
// // //       }
      
// // //       for (let id in connections) {
// // //         connections[id].close();
// // //       }
      
// // //       if (socketRef.current) {
// // //         socketRef.current.disconnect();
// // //       }
// // //     } catch (e) {
// // //       console.log(e);
// // //     }
// // //     routeTo("/home");
// // //   };

// // //   const addMessage = (data, sender, socketIdSender) => {
// // //     setMessages((prevMessages) => [
// // //       ...prevMessages,
// // //       { sender: sender, data: data },
// // //     ]);
// // //     if (socketIdSender !== socketIdRef.current) {
// // //       setNewMessages((prev) => prev + 1);
// // //     }
// // //   };

// // //   const sendMessage = () => {
// // //     if (message.trim() && socketRef.current) {
// // //       socketRef.current.emit("chat-message", message, username);
// // //       setMessage("");
// // //     }
// // //   };

// // //   const handleKeyPress = (e) => {
// // //     if (e.key === "Enter" && !e.shiftKey) {
// // //       e.preventDefault();
// // //       sendMessage();
// // //     }
// // //   };

// // //   const connect = () => {
// // //     if (username.trim()) {
// // //       setIsConnecting(true);
// // //       setAskForUsername(false);
// // //       getMedia();
// // //     }
// // //   };

// // //   const toggleChat = () => {
// // //     setModal(!showModal);
// // //     if (!showModal) {
// // //       setNewMessages(0);
// // //     }
// // //   };

// // //   return (
// // //     <div className={styles.mainContainer}>
// // //       {askForUsername ? (
// // //         <div className={styles.lobbyContainer}>
// // //           <div className={styles.lobbyCard}>
// // //             <h1 className={styles.lobbyTitle}>Join Video Conference</h1>
// // //             <p className={styles.lobbySubtitle}>Enter your name to get started</p>
            
// // //             <div className={styles.previewContainer}>
// // //               <video
// // //                 ref={localVideoref}
// // //                 autoPlay
// // //                 muted
// // //                 className={styles.previewVideo}
// // //               ></video>
// // //               <div className={styles.previewOverlay}>
// // //                 <Avatar className={styles.previewAvatar}>
// // //                   {username.charAt(0).toUpperCase() || "?"}
// // //                 </Avatar>
// // //               </div>
// // //             </div>

// // //             <TextField
// // //               fullWidth
// // //               id="username-input"
// // //               label="Your Name"
// // //               value={username}
// // //               onChange={(e) => setUsername(e.target.value)}
// // //               variant="outlined"
// // //               className={styles.usernameInput}
// // //               onKeyPress={(e) => e.key === "Enter" && connect()}
// // //               autoFocus
// // //             />
            
// // //             <Button
// // //               fullWidth
// // //               variant="contained"
// // //               onClick={connect}
// // //               disabled={!username.trim() || isConnecting}
// // //               className={styles.joinButton}
// // //               size="large"
// // //             >
// // //               {isConnecting ? "Joining..." : "Join Meeting"}
// // //             </Button>

// // //             <div className={styles.permissionInfo}>
// // //               <p>Camera: {videoAvailable ? "✓ Available" : "✗ Not available"}</p>
// // //               <p>Microphone: {audioAvailable ? "✓ Available" : "✗ Not available"}</p>
// // //             </div>
// // //           </div>
// // //         </div>
// // //       ) : (
// // //         <div className={styles.meetVideoContainer}>
// // //           {showModal && (
// // //             <div className={styles.chatRoom}>
// // //               <div className={styles.chatContainer}>
// // //                 <div className={styles.chatHeader}>
// // //                   <h2>Chat</h2>
// // //                   <IconButton onClick={toggleChat} size="small">
// // //                     <CloseIcon />
// // //                   </IconButton>
// // //                 </div>

// // //                 <div className={styles.chattingDisplay}>
// // //                   {messages.length > 0 ? (
// // //                     messages.map((item, index) => (
// // //                       <div
// // //                         key={index}
// // //                         className={`${styles.messageItem} ${
// // //                           item.sender === username ? styles.myMessage : styles.otherMessage
// // //                         }`}
// // //                       >
// // //                         <p className={styles.messageSender}>{item.sender}</p>
// // //                         <p className={styles.messageData}>{item.data}</p>
// // //                       </div>
// // //                     ))
// // //                   ) : (
// // //                     <div className={styles.noMessages}>
// // //                       <p>No messages yet</p>
// // //                       <p>Start the conversation!</p>
// // //                     </div>
// // //                   )}
// // //                 </div>

// // //                 <div className={styles.chattingArea}>
// // //                   <TextField
// // //                     fullWidth
// // //                     value={message}
// // //                     onChange={(e) => setMessage(e.target.value)}
// // //                     onKeyPress={handleKeyPress}
// // //                     placeholder="Type a message..."
// // //                     variant="outlined"
// // //                     size="small"
// // //                   />
// // //                   <IconButton
// // //                     onClick={sendMessage}
// // //                     color="primary"
// // //                     disabled={!message.trim()}
// // //                   >
// // //                     <SendIcon />
// // //                   </IconButton>
// // //                 </div>
// // //               </div>
// // //             </div>
// // //           )}

// // //           <div className={styles.videoGrid}>
// // //             <div className={styles.localVideoWrapper}>
// // //               <video
// // //                 className={styles.localVideo}
// // //                 ref={localVideoref}
// // //                 autoPlay
// // //                 muted
// // //                 playsInline
// // //               ></video>
// // //               <div className={styles.videoLabel}>You {screen && "(Sharing Screen)"}</div>
// // //             </div>

// // //             {videos.map((video) => (
// // //               <div key={video.socketId} className={styles.remoteVideoWrapper}>
// // //                 <video
// // //                   ref={(ref) => {
// // //                     if (ref && video.stream) {
// // //                       ref.srcObject = video.stream;
// // //                     }
// // //                   }}
// // //                   autoPlay
// // //                   playsInline
// // //                   className={styles.remoteVideo}
// // //                 ></video>
// // //                 <div className={styles.videoLabel}>Participant</div>
// // //               </div>
// // //             ))}
// // //           </div>

// // //           <div className={styles.controlsContainer}>
// // //             <div className={styles.buttonContainers}>
// // //               <IconButton
// // //                 onClick={handleVideo}
// // //                 className={`${styles.controlButton} ${!video ? styles.buttonOff : ""}`}
// // //               >
// // //                 {video ? <VideocamIcon /> : <VideocamOffIcon />}
// // //               </IconButton>

// // //               <IconButton
// // //                 onClick={handleAudio}
// // //                 className={`${styles.controlButton} ${!audio ? styles.buttonOff : ""}`}
// // //               >
// // //                 {audio ? <MicIcon /> : <MicOffIcon />}
// // //               </IconButton>

// // //               {screenAvailable && (
// // //                 <IconButton
// // //                   onClick={handleScreen}
// // //                   className={`${styles.controlButton} ${screen ? styles.buttonActive : ""}`}
// // //                 >
// // //                   {screen ? <StopScreenShareIcon /> : <ScreenShareIcon />}
// // //                 </IconButton>
// // //               )}

// // //               <IconButton onClick={handleEndCall} className={styles.endCallButton}>
// // //                 <CallEndIcon />
// // //               </IconButton>

// // //               <Badge badgeContent={newMessages} color="error">
// // //                 <IconButton onClick={toggleChat} className={styles.controlButton}>
// // //                   <ChatIcon />
// // //                 </IconButton>
// // //               </Badge>
// // //             </div>
// // //           </div>
// // //         </div>
// // //       )}
// // //     </div>
// // //   );
// // // }
// // // import React, { useEffect, useRef, useState } from "react";
// // // import { useNavigate } from "react-router-dom";
// // // import io from "socket.io-client";
// // // import { Badge, IconButton, TextField, Button } from "@mui/material";
// // // import {
// // //   Videocam as VideocamIcon,
// // //   VideocamOff as VideocamOffIcon,
// // //   CallEnd as CallEndIcon,
// // //   Mic as MicIcon,
// // //   MicOff as MicOffIcon,
// // //   ScreenShare as ScreenShareIcon,
// // //   StopScreenShare as StopScreenShareIcon,
// // //   Chat as ChatIcon,
// // // } from "@mui/icons-material";
// // // import styles from "../styles/videoComponent.module.css";
// // // import server from "../environment";

// // // const server_url = server;

// // // let connections = {};

// // // const peerConfigConnections = {
// // //   iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
// // // };

// // // export default function VideoMeetComponent() {
// // //   const socketRef = useRef();
// // //   const socketIdRef = useRef();
// // //   const localVideoref = useRef();

// // //   const [videoAvailable, setVideoAvailable] = useState(true);
// // //   const [audioAvailable, setAudioAvailable] = useState(true);
// // //   const [video, setVideo] = useState([]);
// // //   const [audio, setAudio] = useState();
// // //   const [screen, setScreen] = useState();
// // //   const [showModal, setModal] = useState(true);
// // //   const [screenAvailable, setScreenAvailable] = useState();
// // //   const [messages, setMessages] = useState([]);
// // //   const [message, setMessage] = useState("");
// // //   const [newMessages, setNewMessages] = useState(3);
// // //   const [askForUsername, setAskForUsername] = useState(true);
// // //   const [username, setUsername] = useState("");
// // //   const videoRef = useRef([]);
// // //   const [videos, setVideos] = useState([]);

// // //   const routeTo = useNavigate();

// // //   useEffect(() => {
// // //     console.log("HELLO");
// // //     getPermissions();
// // //   }, []);

// // //   const getDislayMedia = () => {
// // //     if (screen) {
// // //       if (navigator.mediaDevices.getDisplayMedia) {
// // //         navigator.mediaDevices
// // //           .getDisplayMedia({ video: true, audio: true })
// // //           .then(getDislayMediaSuccess)
// // //           .then((stream) => {})
// // //           .catch((e) => console.log(e));
// // //       }
// // //     }
// // //   };

// // //   const getPermissions = async () => {
// // //     try {
// // //       const videoPermission = await navigator.mediaDevices.getUserMedia({
// // //         video: true,
// // //       });
// // //       if (videoPermission) {
// // //         setVideoAvailable(true);
// // //         console.log("Video permission granted");
// // //       } else {
// // //         setVideoAvailable(false);
// // //         console.log("Video permission denied");
// // //       }

// // //       const audioPermission = await navigator.mediaDevices.getUserMedia({
// // //         audio: true,
// // //       });
// // //       if (audioPermission) {
// // //         setAudioAvailable(true);
// // //         console.log("Audio permission granted");
// // //       } else {
// // //         setAudioAvailable(false);
// // //         console.log("Audio permission denied");
// // //       }

// // //       if (navigator.mediaDevices.getDisplayMedia) {
// // //         setScreenAvailable(true);
// // //       } else {
// // //         setScreenAvailable(false);
// // //       }

// // //       if (videoAvailable || audioAvailable) {
// // //         const userMediaStream = await navigator.mediaDevices.getUserMedia({
// // //           video: videoAvailable,
// // //           audio: audioAvailable,
// // //         });
// // //         if (userMediaStream) {
// // //           window.localStream = userMediaStream;
// // //           if (localVideoref.current) {
// // //             localVideoref.current.srcObject = userMediaStream;
// // //           }
// // //         }
// // //       }
// // //     } catch (error) {
// // //       console.log(error);
// // //     }
// // //   };

// // //   useEffect(() => {
// // //     if (video !== undefined && audio !== undefined) {
// // //       getUserMedia();
// // //       console.log("SET STATE HAS ", video, audio);
// // //     }
// // //   }, [video, audio]);

// // //   const getMedia = () => {
// // //     setVideo(videoAvailable);
// // //     setAudio(audioAvailable);
// // //     connectToSocketServer();
// // //   };

// // //   const getUserMediaSuccess = (stream) => {
// // //     try {
// // //       window.localStream.getTracks().forEach((track) => track.stop());
// // //     } catch (e) {
// // //       console.log(e);
// // //     }

// // //     window.localStream = stream;
// // //     localVideoref.current.srcObject = stream;

// // //     for (let id in connections) {
// // //       if (id === socketIdRef.current) continue;

// // //       connections[id].addStream(window.localStream);

// // //       connections[id].createOffer().then((description) => {
// // //         console.log(description);
// // //         connections[id]
// // //           .setLocalDescription(description)
// // //           .then(() => {
// // //             socketRef.current.emit(
// // //               "signal",
// // //               id,
// // //               JSON.stringify({ sdp: connections[id].localDescription })
// // //             );
// // //           })
// // //           .catch((e) => console.log(e));
// // //       });
// // //     }

// // //     stream.getTracks().forEach(
// // //       (track) =>
// // //         (track.onended = () => {
// // //           setVideo(false);
// // //           setAudio(false);

// // //           try {
// // //             let tracks = localVideoref.current.srcObject.getTracks();
// // //             tracks.forEach((track) => track.stop());
// // //           } catch (e) {
// // //             console.log(e);
// // //           }

// // //           let blackSilence = (...args) =>
// // //             new MediaStream([black(...args), silence()]);
// // //           window.localStream = blackSilence();
// // //           localVideoref.current.srcObject = window.localStream;

// // //           for (let id in connections) {
// // //             connections[id].addStream(window.localStream);

// // //             connections[id].createOffer().then((description) => {
// // //               connections[id]
// // //                 .setLocalDescription(description)
// // //                 .then(() => {
// // //                   socketRef.current.emit(
// // //                     "signal",
// // //                     id,
// // //                     JSON.stringify({ sdp: connections[id].localDescription })
// // //                   );
// // //                 })
// // //                 .catch((e) => console.log(e));
// // //             });
// // //           }
// // //         })
// // //     );
// // //   };

// // //   const getUserMedia = () => {
// // //     if ((video && videoAvailable) || (audio && audioAvailable)) {
// // //       navigator.mediaDevices
// // //         .getUserMedia({ video: video, audio: audio })
// // //         .then(getUserMediaSuccess)
// // //         .then((stream) => {})
// // //         .catch((e) => console.log(e));
// // //     } else {
// // //       try {
// // //         let tracks = localVideoref.current.srcObject.getTracks();
// // //         tracks.forEach((track) => track.stop());
// // //       } catch (e) {}
// // //     }
// // //   };

// // //   const getDislayMediaSuccess = (stream) => {
// // //     console.log("HERE");
// // //     try {
// // //       window.localStream.getTracks().forEach((track) => track.stop());
// // //     } catch (e) {
// // //       console.log(e);
// // //     }

// // //     window.localStream = stream;
// // //     localVideoref.current.srcObject = stream;

// // //     for (let id in connections) {
// // //       if (id === socketIdRef.current) continue;

// // //       connections[id].addStream(window.localStream);

// // //       connections[id].createOffer().then((description) => {
// // //         connections[id]
// // //           .setLocalDescription(description)
// // //           .then(() => {
// // //             socketRef.current.emit(
// // //               "signal",
// // //               id,
// // //               JSON.stringify({ sdp: connections[id].localDescription })
// // //             );
// // //           })
// // //           .catch((e) => console.log(e));
// // //       });
// // //     }

// // //     stream.getTracks().forEach(
// // //       (track) =>
// // //         (track.onended = () => {
// // //           setScreen(false);

// // //           try {
// // //             let tracks = localVideoref.current.srcObject.getTracks();
// // //             tracks.forEach((track) => track.stop());
// // //           } catch (e) {
// // //             console.log(e);
// // //           }

// // //           let blackSilence = (...args) =>
// // //             new MediaStream([black(...args), silence()]);
// // //           window.localStream = blackSilence();
// // //           localVideoref.current.srcObject = window.localStream;

// // //           getUserMedia();
// // //         })
// // //     );
// // //   };

// // //   const gotMessageFromServer = (fromId, message) => {
// // //     var signal = JSON.parse(message);

// // //     if (fromId !== socketIdRef.current) {
// // //       if (signal.sdp) {
// // //         connections[fromId]
// // //           .setRemoteDescription(new RTCSessionDescription(signal.sdp))
// // //           .then(() => {
// // //             if (signal.sdp.type === "offer") {
// // //               connections[fromId]
// // //                 .createAnswer()
// // //                 .then((description) => {
// // //                   connections[fromId]
// // //                     .setLocalDescription(description)
// // //                     .then(() => {
// // //                       socketRef.current.emit(
// // //                         "signal",
// // //                         fromId,
// // //                         JSON.stringify({
// // //                           sdp: connections[fromId].localDescription,
// // //                         })
// // //                       );
// // //                     })
// // //                     .catch((e) => console.log(e));
// // //                 })
// // //                 .catch((e) => console.log(e));
// // //             }
// // //           })
// // //           .catch((e) => console.log(e));
// // //       }

// // //       if (signal.ice) {
// // //         connections[fromId]
// // //           .addIceCandidate(new RTCIceCandidate(signal.ice))
// // //           .catch((e) => console.log(e));
// // //       }
// // //     }
// // //   };

// // //   const connectToSocketServer = () => {
// // //     socketRef.current = io.connect(server_url, { secure: false });

// // //     socketRef.current.on("signal", gotMessageFromServer);

// // //     socketRef.current.on("connect", () => {
// // //       socketRef.current.emit("join-call", window.location.href);
// // //       socketIdRef.current = socketRef.current.id;

// // //       socketRef.current.on("chat-message", addMessage);

// // //       socketRef.current.on("user-left", (id) => {
// // //         setVideos((videos) => videos.filter((video) => video.socketId !== id));
// // //       });

// // //       socketRef.current.on("user-joined", (id, clients) => {
// // //         clients.forEach((socketListId) => {
// // //           connections[socketListId] = new RTCPeerConnection(
// // //             peerConfigConnections
// // //           );
// // //           // Wait for their ice candidate
// // //           connections[socketListId].onicecandidate = function (event) {
// // //             if (event.candidate != null) {
// // //               socketRef.current.emit(
// // //                 "signal",
// // //                 socketListId,
// // //                 JSON.stringify({ ice: event.candidate })
// // //               );
// // //             }
// // //           };

// // //           // Wait for their video stream
// // //           connections[socketListId].onaddstream = (event) => {
// // //             console.log("BEFORE:", videoRef.current);
// // //             console.log("FINDING ID: ", socketListId);

// // //             let videoExists = videoRef.current.find(
// // //               (video) => video.socketId === socketListId
// // //             );

// // //             if (videoExists) {
// // //               console.log("FOUND EXISTING");

// // //               // Update the stream of the existing video
// // //               setVideos((videos) => {
// // //                 const updatedVideos = videos.map((video) =>
// // //                   video.socketId === socketListId
// // //                     ? { ...video, stream: event.stream }
// // //                     : video
// // //                 );
// // //                 videoRef.current = updatedVideos;
// // //                 return updatedVideos;
// // //               });
// // //             } else {
// // //               // Create a new video
// // //               console.log("CREATING NEW");
// // //               let newVideo = {
// // //                 socketId: socketListId,
// // //                 stream: event.stream,
// // //                 autoplay: true,
// // //                 playsinline: true,
// // //               };

// // //               setVideos((videos) => {
// // //                 const updatedVideos = [...videos, newVideo];
// // //                 videoRef.current = updatedVideos;
// // //                 return updatedVideos;
// // //               });
// // //             }
// // //           };

// // //           // Add the local video stream
// // //           if (window.localStream !== undefined && window.localStream !== null) {
// // //             connections[socketListId].addStream(window.localStream);
// // //           } else {
// // //             let blackSilence = (...args) =>
// // //               new MediaStream([black(...args), silence()]);
// // //             window.localStream = blackSilence();
// // //             connections[socketListId].addStream(window.localStream);
// // //           }
// // //         });

// // //         if (id === socketIdRef.current) {
// // //           for (let id2 in connections) {
// // //             if (id2 === socketIdRef.current) continue;

// // //             try {
// // //               connections[id2].addStream(window.localStream);
// // //             } catch (e) {}

// // //             connections[id2].createOffer().then((description) => {
// // //               connections[id2]
// // //                 .setLocalDescription(description)
// // //                 .then(() => {
// // //                   socketRef.current.emit(
// // //                     "signal",
// // //                     id2,
// // //                     JSON.stringify({ sdp: connections[id2].localDescription })
// // //                   );
// // //                 })
// // //                 .catch((e) => console.log(e));
// // //             });
// // //           }
// // //         }
// // //       });
// // //     });
// // //   };

// // //   const silence = () => {
// // //     let ctx = new AudioContext();
// // //     let oscillator = ctx.createOscillator();
// // //     let dst = oscillator.connect(ctx.createMediaStreamDestination());
// // //     oscillator.start();
// // //     ctx.resume();
// // //     return Object.assign(dst.stream.getAudioTracks()[0], { enabled: false });
// // //   };
// // //   const black = ({ width = 640, height = 480 } = {}) => {
// // //     let canvas = Object.assign(document.createElement("canvas"), {
// // //       width,
// // //       height,
// // //     });
// // //     canvas.getContext("2d").fillRect(0, 0, width, height);
// // //     let stream = canvas.captureStream();
// // //     return Object.assign(stream.getVideoTracks()[0], { enabled: false });
// // //   };

// // //   const handleVideo = () => {
// // //     setVideo(!video);
// // //     getUserMedia();
// // //   };
// // //   const handleAudio = () => {
// // //     setAudio(!audio);
// // //     getUserMedia();
// // //   };

// // //   useEffect(() => {
// // //     if (screen !== undefined) {
// // //       getDislayMedia();
// // //     }
// // //   }, [screen]);
// // //   const handleScreen = () => {
// // //     setScreen(!screen);
// // //   };

// // //   const handleEndCall = () => {
// // //     try {
// // //       let tracks = localVideoref.current.srcObject.getTracks();
// // //       tracks.forEach((track) => track.stop());
// // //     } catch (e) {}
// // //     routeTo("/home");
// // //   };

// // //   const openChat = () => {
// // //     setModal(true);
// // //     setNewMessages(0);
// // //   };
// // //   const closeChat = () => {
// // //     setModal(false);
// // //   };
// // //   const handleMessage = (e) => {
// // //     setMessage(e.target.value);
// // //   };

// // //   const addMessage = (data, sender, socketIdSender) => {
// // //     setMessages((prevMessages) => [
// // //       ...prevMessages,
// // //       { sender: sender, data: data },
// // //     ]);
// // //     if (socketIdSender !== socketIdRef.current) {
// // //       setNewMessages((prevNewMessages) => prevNewMessages + 1);
// // //     }
// // //   };

// // //   const sendMessage = () => {
// // //     console.log(socketRef.current);
// // //     socketRef.current.emit("chat-message", message, username);
// // //     setMessage("");
// // //   };

// // //   const connect = () => {
// // //     setAskForUsername(false);
// // //     getMedia();
// // //   };

// // //   return (
// // //     <div>
// // //       {askForUsername === true ? (
// // //         <div>
// // //           <h2>Enter into Lobby </h2>
// // //           <TextField
// // //             id="outlined-basic"
// // //             label="Username"
// // //             value={username}
// // //             onChange={(e) => setUsername(e.target.value)}
// // //             variant="outlined"
// // //           />
// // //           <Button variant="contained" onClick={connect}>
// // //             Connect
// // //           </Button>

// // //           <div>
// // //             <video ref={localVideoref} autoPlay muted></video>
// // //           </div>
// // //         </div>
// // //       ) : (
// // //         <div className={styles.meetVideoContainer}>
// // //           {showModal ? (
// // //             <div className={styles.chatRoom}>
// // //               <div className={styles.chatContainer}>
// // //                 <h1>Chat</h1>

// // //                 <div className={styles.chattingDisplay}>
// // //                   {messages.length !== 0 ? (
// // //                     messages.map((item, index) => {
// // //                       console.log(messages);
// // //                       return (
// // //                         <div style={{ marginBottom: "20px" }} key={index}>
// // //                           <p style={{ fontWeight: "bold" }}>{item.sender}</p>
// // //                           <p>{item.data}</p>
// // //                         </div>
// // //                       );
// // //                     })
// // //                   ) : (
// // //                     <p>No Messages Yet</p>
// // //                   )}
// // //                 </div>

// // //                 <div className={styles.chattingArea}>
// // //                   <TextField
// // //                     value={message}
// // //                     onChange={(e) => setMessage(e.target.value)}
// // //                     id="outlined-basic"
// // //                     label="Enter Your chat"
// // //                     variant="outlined"
// // //                   />
// // //                   <Button variant="contained" onClick={sendMessage}>
// // //                     Send
// // //                   </Button>
// // //                 </div>
// // //               </div>
// // //             </div>
// // //           ) : (
// // //             <></>
// // //           )}

// // //           <div className={styles.buttonContainers}>
// // //             <IconButton onClick={handleVideo} style={{ color: "white" }}>
// // //               {video === true ? <VideocamIcon /> : <VideocamOffIcon />}
// // //             </IconButton>
// // //             <IconButton onClick={handleEndCall} style={{ color: "red" }}>
// // //               <CallEndIcon />
// // //             </IconButton>
// // //             <IconButton onClick={handleAudio} style={{ color: "white" }}>
// // //               {audio === true ? <MicIcon /> : <MicOffIcon />}
// // //             </IconButton>

// // //             {screenAvailable === true ? (
// // //               <IconButton onClick={handleScreen} style={{ color: "white" }}>
// // //                 {screen === true ? (
// // //                   <StopScreenShareIcon />
// // //                 ) : (
// // //                   <ScreenShareIcon />
// // //                 )}
// // //               </IconButton>
// // //             ) : (
// // //               <></>
// // //             )}

// // //             <Badge badgeContent={newMessages} max={999} color="secondary">
// // //               <IconButton
// // //                 onClick={() => setModal(!showModal)}
// // //                 style={{ color: "white" }}
// // //               >
// // //                 <ChatIcon />{" "}
// // //               </IconButton>
// // //             </Badge>
// // //           </div>

// // //           <video
// // //             className={styles.meetUserVideo}
// // //             ref={localVideoref}
// // //             autoPlay
// // //             muted
// // //           ></video>

// // //           <div className={styles.conferenceView}>
// // //             {videos.map((video) => (
// // //               <div key={video.socketId}>
// // //                 <video
// // //                   data-socket={video.socketId}
// // //                   ref={(ref) => {
// // //                     if (ref && video.stream) {
// // //                       ref.srcObject = video.stream;
// // //                     }
// // //                   }}
// // //                   autoPlay
// // //                 ></video>
// // //               </div>
// // //             ))}
// // //           </div>
// // //         </div>
// // //       )}
// // //     </div>
// // //   );
// // // }


// // // import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
// // // import io from "socket.io-client";
// // // import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";

// // // const SERVER_URL = 'YOUR_SERVER_URL_HERE';
// // // const PEER_CONFIG = {
// // //   iceServers: [
// // //     { urls: "stun:stun.l.google.com:19302" },
// // //     { urls: "stun:stun1.l.google.com:19302" }
// // //   ]
// // // };

// // // // Video Component (with fullscreen toggle)
// // // function VideoComponent({ socketId, stream, username = '', position, styleOverrides = {}, onFullscreenToggle }) {
// // //   const videoRef = useRef(null);
// // //   const containerRef = useRef(null);

// // //   const toggleFullscreen = useCallback(() => {
// // //     if (!containerRef.current) return;
// // //     if (document.fullscreenElement) {
// // //       document.exitFullscreen();
// // //       onFullscreenToggle?.(false);
// // //     } else {
// // //       containerRef.current.requestFullscreen();
// // //       onFullscreenToggle?.(true);
// // //     }
// // //   }, [onFullscreenToggle]);

// // //   useEffect(() => {
// // //     if (stream && videoRef.current) {
// // //       videoRef.current.srcObject = stream;
// // //       videoRef.current.play().catch(e => console.log('Autoplay prevented:', e));
// // //     }
// // //   }, [stream]);

// // //   return (
// // //     <div
// // //       ref={containerRef}
// // //       style={{
// // //         position: 'absolute',
// // //         ...position,
// // //         width: '400px',
// // //         height: '300px',
// // //         ...styleOverrides,
// // //         transition: 'all 0.3s ease',
// // //         zIndex: 3,
// // //         cursor: 'pointer'
// // //       }}
// // //       onDoubleClick={toggleFullscreen}
// // //     >
// // //       <video
// // //         ref={videoRef}
// // //         autoPlay
// // //         playsInline
// // //         muted={socketId === 'local'}
// // //         style={{
// // //           width: '100%',
// // //           height: '100%',
// // //           objectFit: 'cover',
// // //           borderRadius: '12px'
// // //         }}
// // //       />
// // //       {username && (
// // //         <div style={styles.nameOverlay}>
// // //           {username}
// // //         </div>
// // //       )}
// // //     </div>
// // //   );
// // // }

// // // export default function VideoMeetComponent() {
// // //   const socketRef = useRef();
// // //   const socketIdRef = useRef();
// // //   const localVideoRef = useRef();
// // //   const connectionsRef = useRef({});
// // //   const localStreamRef = useRef();
// // //   const [videoAvailable, setVideoAvailable] = useState(false);
// // //   const [audioAvailable, setAudioAvailable] = useState(false);
// // //   const [video, setVideo] = useState(false);
// // //   const [audio, setAudio] = useState(false);
// // //   const [screen, setScreen] = useState(false);
// // //   const [chatOpen, setChatOpen] = useState(false);
// // //   const [screenAvailable, setScreenAvailable] = useState(false);
// // //   const [messages, setMessages] = useState([]);
// // //   const [message, setMessage] = useState("");
// // //   const [newMessages, setNewMessages] = useState(0);
// // //   const [askForUsername, setAskForUsername] = useState(true);
// // //   const [username, setUsername] = useState("");
// // //   const [meetingCode, setMeetingCode] = useState("");
// // //   const [isCreatingMeeting, setIsCreatingMeeting] = useState(false);
// // //   const [videos, setVideos] = useState([]);
// // //   const [localVideoPos, setLocalVideoPos] = useState({ x: 0, y: 0 });
// // //   const videoPositionsRef = useRef({});
// // //   const panelGroupRef = useRef(null);
// // //   const [fullscreenVideo, setFullscreenVideo] = useState(null);

// // //   useEffect(() => {
// // //     checkPermissions();
// // //     return () => cleanup();
// // //   }, []);

// // //   const cleanup = () => {
// // //     if (localStreamRef.current) {
// // //       localStreamRef.current.getTracks().forEach(track => track.stop());
// // //     }
// // //     Object.values(connectionsRef.current).forEach(conn => {
// // //       conn.close();
// // //     });
// // //     if (socketRef.current) {
// // //       socketRef.current.disconnect();
// // //     }
// // //     setLocalVideoPos({ x: 0, y: 0 });
// // //     videoPositionsRef.current = {};
// // //     if (document.fullscreenElement) {
// // //       document.exitFullscreen();
// // //     }
// // //   };

// // //   const checkPermissions = async () => {
// // //     try {
// // //       const videoStream = await navigator.mediaDevices.getUserMedia({ video: true });
// // //       setVideoAvailable(true);
// // //       videoStream.getTracks().forEach(track => track.stop());
// // //     } catch (error) {
// // //       console.log('Video permission denied:', error);
// // //       setVideoAvailable(false);
// // //     }
// // //     try {
// // //       const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
// // //       setAudioAvailable(true);
// // //       audioStream.getTracks().forEach(track => track.stop());
// // //     } catch (error) {
// // //       console.log('Audio permission denied:', error);
// // //       setAudioAvailable(false);
// // //     }
// // //     setScreenAvailable(!!navigator.mediaDevices.getDisplayMedia);
// // //   };

// // //   const createBlackSilence = useCallback(() => {
// // //     const canvas = document.createElement("canvas");
// // //     canvas.width = 640;
// // //     canvas.height = 480;
// // //     const ctx = canvas.getContext('2d');
// // //     ctx.fillRect(0, 0, 640, 480);
// // //     const videoTrack = canvas.captureStream().getVideoTracks()[0];
// // //     videoTrack.enabled = false;
// // //     const audioCtx = new AudioContext();
// // //     const oscillator = audioCtx.createOscillator();
// // //     const dst = oscillator.connect(audioCtx.createMediaStreamDestination());
// // //     oscillator.start();
// // //     audioCtx.resume();
// // //     const audioTrack = dst.stream.getAudioTracks()[0];
// // //     audioTrack.enabled = false;
// // //     return new MediaStream([videoTrack, audioTrack]);
// // //   }, []);

// // //   const updatePeerConnections = useCallback((stream) => {
// // //     Object.entries(connectionsRef.current).forEach(([id, connection]) => {
// // //       if (id === socketIdRef.current) return;
// // //       const senders = connection.getSenders();
// // //       stream.getTracks().forEach(track => {
// // //         const sender = senders.find(s => s.track?.kind === track.kind);
// // //         if (sender) {
// // //           sender.replaceTrack(track);
// // //         } else {
// // //           connection.addTrack(track, stream);
// // //         }
// // //       });
// // //       connection.createOffer()
// // //         .then(description => connection.setLocalDescription(description))
// // //         .then(() => {
// // //           socketRef.current.emit('signal', id, JSON.stringify({
// // //             sdp: connection.localDescription
// // //           }));
// // //         })
// // //         .catch(e => console.error('Error creating offer:', e));
// // //     });
// // //   }, []);

// // //   const getUserMedia = useCallback(async (videoEnabled, audioEnabled) => {
// // //     try {
// // //       if (localStreamRef.current) {
// // //         localStreamRef.current.getTracks().forEach(track => track.stop());
// // //       }
// // //       let stream;
// // //       if ((videoEnabled && videoAvailable) || (audioEnabled && audioAvailable)) {
// // //         stream = await navigator.mediaDevices.getUserMedia({
// // //           video: videoEnabled && videoAvailable,
// // //           audio: audioEnabled && audioAvailable
// // //         });
// // //       } else {
// // //         stream = createBlackSilence();
// // //       }
// // //       localStreamRef.current = stream;
// // //       if (localVideoRef.current) {
// // //         localVideoRef.current.srcObject = stream;
// // //         localVideoRef.current.play().catch(e => console.log('Autoplay prevented:', e));
// // //       }
// // //       updatePeerConnections(stream);
// // //       stream.getTracks().forEach(track => {
// // //         track.onended = () => {
// // //           setVideo(false);
// // //           setAudio(false);
// // //           const blackStream = createBlackSilence();
// // //           localStreamRef.current = blackStream;
// // //           if (localVideoRef.current) {
// // //             localVideoRef.current.srcObject = blackStream;
// // //           }
// // //           updatePeerConnections(blackStream);
// // //         };
// // //       });
// // //     } catch (error) {
// // //       console.error('Error getting user media:', error);
// // //     }
// // //   }, [videoAvailable, audioAvailable, createBlackSilence, updatePeerConnections]);

// // //   const getDisplayMedia = useCallback(async () => {
// // //     try {
// // //       if (localStreamRef.current) {
// // //         localStreamRef.current.getTracks().forEach(track => track.stop());
// // //       }
// // //       const stream = await navigator.mediaDevices.getDisplayMedia({
// // //         video: true,
// // //         audio: true
// // //       });
// // //       localStreamRef.current = stream;
// // //       if (localVideoRef.current) {
// // //         localVideoRef.current.srcObject = stream;
// // //         localVideoRef.current.play().catch(e => console.log('Autoplay prevented:', e));
// // //       }
// // //       updatePeerConnections(stream);
// // //       stream.getTracks().forEach(track => {
// // //         track.onended = () => {
// // //           setScreen(false);
// // //           getUserMedia(video, audio);
// // //         };
// // //       });
// // //     } catch (error) {
// // //       console.error('Error getting display media:', error);
// // //       setScreen(false);
// // //     }
// // //   }, [video, audio, updatePeerConnections, getUserMedia]);

// // //   useEffect(() => {
// // //     if (!askForUsername && (video !== undefined && audio !== undefined)) {
// // //       getUserMedia(video, audio);
// // //     }
// // //   }, [video, audio, askForUsername, getUserMedia]);

// // //   useEffect(() => {
// // //     if (screen && !askForUsername) {
// // //       getDisplayMedia();
// // //     }
// // //   }, [screen, askForUsername, getDisplayMedia]);

// // //   const gotMessageFromServer = useCallback((fromId, message) => {
// // //     const signal = JSON.parse(message);
// // //     const connection = connectionsRef.current[fromId];
// // //     if (!connection || fromId === socketIdRef.current) return;
// // //     if (signal.sdp) {
// // //       connection.setRemoteDescription(new RTCSessionDescription(signal.sdp))
// // //         .then(() => {
// // //           if (signal.sdp.type === 'offer') {
// // //             return connection.createAnswer();
// // //           }
// // //         })
// // //         .then(description => {
// // //           if (description) {
// // //             return connection.setLocalDescription(description);
// // //           }
// // //         })
// // //         .then(() => {
// // //           if (signal.sdp.type === 'offer') {
// // //             socketRef.current.emit('signal', fromId, JSON.stringify({
// // //               sdp: connection.localDescription
// // //             }));
// // //           }
// // //         })
// // //         .catch(e => console.error('Error handling SDP:', e));
// // //     }
// // //     if (signal.ice) {
// // //       connection.addIceCandidate(new RTCIceCandidate(signal.ice))
// // //         .catch(e => console.error('Error adding ICE candidate:', e));
// // //     }
// // //   }, []);

// // //   const addMessage = useCallback((data, sender, socketIdSender) => {
// // //     setMessages(prev => [...prev, { sender, data, timestamp: Date.now() }]);
// // //     if (socketIdSender !== socketIdRef.current) {
// // //       setNewMessages(prev => prev + 1);
// // //     }
// // //   }, []);

// // //   const handleFullscreenToggle = useCallback((isFullscreen) => {
// // //     setFullscreenVideo(isFullscreen ? 'fullscreen' : null);
// // //   }, []);

// // //   const createPeerConnection = useCallback((socketListId) => {
// // //     if (connectionsRef.current[socketListId]) return connectionsRef.current[socketListId];
// // //     const connection = new RTCPeerConnection(PEER_CONFIG);
// // //     connectionsRef.current[socketListId] = connection;
// // //     connection.onicecandidate = (event) => {
// // //       if (event.candidate) {
// // //         socketRef.current.emit('signal', socketListId, JSON.stringify({
// // //           ice: event.candidate
// // //         }));
// // //       }
// // //     };
// // //     connection.ontrack = (event) => {
// // //       setVideos(prev => {
// // //         const exists = prev.find(v => v.socketId === socketListId);
// // //         const totalVideos = prev.length + 1;
// // //         const positions = calculateVideoPositions(totalVideos);
// // //         const newPos = positions[prev.length] || positions[0];
// // //         videoPositionsRef.current[socketListId] = newPos;

// // //         if (exists) {
// // //           return prev.map(v =>
// // //             v.socketId === socketListId
// // //               ? { ...v, stream: event.streams[0], x: newPos.x, y: newPos.y }
// // //               : v
// // //           );
// // //         }
// // //         return [...prev, {
// // //           socketId: socketListId,
// // //           stream: event.streams[0],
// // //           x: newPos.x,
// // //           y: newPos.y,
// // //           username: ''
// // //         }];
// // //       });
// // //     };
// // //     const stream = localStreamRef.current || createBlackSilence();
// // //     stream.getTracks().forEach(track => {
// // //       connection.addTrack(track, stream);
// // //     });
// // //     return connection;
// // //   }, [createBlackSilence]);

// // //   const calculateVideoPositions = useCallback((videoCount) => {
// // //     const positions = [];
// // //     const containerWidth = window.innerWidth * 0.75;
// // //     const containerHeight = window.innerHeight;
// // //     const videoWidth = 400;
// // //     const videoHeight = 300;
// // //     const maxColumns = Math.floor(containerWidth / (videoWidth + 20));
// // //     const maxRows = Math.floor(containerHeight / (videoHeight + 20));
// // //     const gridSize = Math.min(Math.ceil(videoCount / maxColumns) || 1, maxRows);
// // //     const columns = Math.min(maxColumns, Math.ceil(videoCount / gridSize) || 1);

// // //     const startX = `calc(50% - ${(columns * videoWidth + (columns - 1) * 20) / 2}px)`;
// // //     const startY = `calc(50% - ${(gridSize * videoHeight + (gridSize - 1) * 20) / 2}px)`;

// // //     let index = 0;
// // //     for (let row = 0; row < gridSize; row++) {
// // //       for (let col = 0; col < columns; col++) {
// // //         if (index < videoCount) {
// // //           positions.push({
// // //             x: `calc(${startX} + ${col * (videoWidth + 20)}px)`,
// // //             y: `calc(${startY} + ${row * (videoHeight + 20)}px)`
// // //           });
// // //           index++;
// // //         }
// // //       }
// // //     }
// // //     return positions;
// // //   }, []);

// // //   const connectToSocketServer = useCallback(() => {
// // //     socketRef.current = io.connect(SERVER_URL, { secure: true });
// // //     socketRef.current.on('signal', gotMessageFromServer);
// // //     socketRef.current.on('chat-message', (data, sender, socketIdSender) => {
// // //       addMessage(data, sender, socketIdSender);
// // //     });
// // //     socketRef.current.on('user-username', (id, userName) => {
// // //       setVideos(prev => prev.map(v =>
// // //         v.socketId === id ? { ...v, username: userName } : v
// // //       ));
// // //     });
// // //     socketRef.current.on('connect', () => {
// // //       // Join specific room using meeting code
// // //       socketRef.current.emit('join-call', meetingCode);
// // //       socketIdRef.current = socketRef.current.id;
// // //       socketRef.current.emit('set-username', username);
// // //       socketRef.current.on('user-left', (id) => {
// // //         const leavingUser = videos.find(v => v.socketId === id);
// // //         const name = leavingUser?.username || 'A user';
// // //         addMessage(`${name} left the call`, 'System', socketIdRef.current);
// // //         setVideos(prev => prev.filter(v => v.socketId !== id));
// // //         if (connectionsRef.current[id]) {
// // //           connectionsRef.current[id].close();
// // //           delete connectionsRef.current[id];
// // //         }
// // //         delete videoPositionsRef.current[id];
// // //       });
// // //       socketRef.current.on('user-joined', (id, clients) => {
// // //         if (id === socketIdRef.current) {
// // //           // I'm the new user, connect to all existing users
// // //           clients.filter(c => c !== id).forEach(socketListId => {
// // //             const connection = createPeerConnection(socketListId);
// // //             if (connection) {
// // //               connection.createOffer()
// // //                 .then(description => connection.setLocalDescription(description))
// // //                 .then(() => {
// // //                   socketRef.current.emit('signal', socketListId, JSON.stringify({
// // //                     sdp: connection.localDescription
// // //                   }));
// // //                 })
// // //                 .catch(e => console.error('Error creating offer:', e));
// // //             }
// // //           });
// // //         } else {
// // //           // New user joined (id is the new user), connect to them
// // //           addMessage("A new user joined the call", 'System', socketIdRef.current);
// // //           const connection = createPeerConnection(id);
// // //           if (connection) {
// // //             connection.createOffer()
// // //               .then(description => connection.setLocalDescription(description))
// // //               .then(() => {
// // //                 socketRef.current.emit('signal', id, JSON.stringify({
// // //                   sdp: connection.localDescription
// // //                 }));
// // //               })
// // //               .catch(e => console.error('Error creating offer:', e));
// // //           }
// // //         }
// // //       });
// // //     });
// // //   }, [gotMessageFromServer, addMessage, username, meetingCode, createPeerConnection]);

// // //   const handleVideo = () => setVideo(prev => !prev);
// // //   const handleAudio = () => setAudio(prev => !prev);
// // //   const handleScreen = () => setScreen(prev => !prev);

// // //   const handleEndCall = () => {
// // //     cleanup();
// // //     window.location.href = "/";
// // //   };

// // //   const sendMessage = () => {
// // //     if (message.trim() && socketRef.current) {
// // //       socketRef.current.emit('chat-message', message, username, socketIdRef.current);
// // //       setMessage("");
// // //     }
// // //   };

// // //   const toggleChat = () => {
// // //     setChatOpen(prev => !prev);
// // //     if (newMessages > 0) {
// // //       setNewMessages(0);
// // //     }
// // //   };

// // //   const connect = async () => {
// // //     if (!username.trim() || !meetingCode.trim()) return;
// // //     setAskForUsername(false);
// // //     setVideo(videoAvailable);
// // //     setAudio(audioAvailable);
// // //     getUserMedia(videoAvailable, audioAvailable);
// // //     connectToSocketServer();
// // //   };

// // //   const generateMeetingCode = () => {
// // //     const code = Math.random().toString(36).substring(2, 8).toUpperCase();
// // //     setMeetingCode(code);
// // //     setIsCreatingMeeting(true);
// // //   };

// // //   // Update positions when videos change
// // //   useEffect(() => {
// // //     if (videos.length >= 0) {
// // //       const positions = calculateVideoPositions(videos.length + 1);
// // //       setVideos(prev => prev.map((v, index) => ({ ...v, x: positions[index].x, y: positions[index].y })));
// // //       setLocalVideoPos({ x: positions[videos.length].x, y: positions[videos.length].y });
// // //     }
// // //   }, [videos.length, calculateVideoPositions]);

// // //   const renderedVideos = useMemo(() =>
// // //     videos.map((video) => (
// // //       <VideoComponent
// // //         key={video.socketId}
// // //         socketId={video.socketId}
// // //         stream={video.stream}
// // //         position={{ x: video.x, y: video.y }}
// // //         username={video.username || ''}
// // //         onFullscreenToggle={handleFullscreenToggle}
// // //       />
// // //     )), [videos, handleFullscreenToggle]
// // //   );

// // //   const localVideoComponent = (
// // //     <VideoComponent
// // //       key="local"
// // //       socketId="local"
// // //       stream={localStreamRef.current}
// // //       position={localVideoPos}
// // //       username={username}
// // //       onFullscreenToggle={handleFullscreenToggle}
// // //     />
// // //   );

// // //   if (askForUsername) {
// // //     return (
// // //       <div style={styles.lobbyContainer}>
// // //         <h2 style={styles.lobbyTitle}>Enter Meeting Lobby</h2>
// // //         <div style={styles.inputContainer}>
// // //           <input
// // //             type="text"
// // //             placeholder="Enter your username"
// // //             value={username}
// // //             onChange={e => setUsername(e.target.value)}
// // //             onKeyPress={e => e.key === 'Enter' && meetingCode.trim() && connect()}
// // //             style={styles.input}
// // //           />
// // //         </div>
// // //         <div style={styles.meetingCodeSection}>
// // //           <div style={styles.inputContainer}>
// // //             <input
// // //               type="text"
// // //               placeholder="Enter meeting code"
// // //               value={meetingCode}
// // //               onChange={e => setMeetingCode(e.target.value.toUpperCase())}
// // //               onKeyPress={e => e.key === 'Enter' && username.trim() && connect()}
// // //               style={styles.input}
// // //               disabled={isCreatingMeeting}
// // //             />
// // //           </div>
// // //           <div style={styles.buttonGroup}>
// // //             <button
// // //               onClick={connect}
// // //               disabled={!username.trim() || !meetingCode.trim()}
// // //               style={{
// // //                 ...styles.button,
// // //                 backgroundColor: (username.trim() && meetingCode.trim()) ? '#4a9eff' : '#555',
// // //                 ...((username.trim() && meetingCode.trim()) ? {} : styles.buttonDisabled)
// // //               }}
// // //             >
// // //               Join Meeting
// // //             </button>
// // //             <button
// // //               onClick={generateMeetingCode}
// // //               style={{
// // //                 ...styles.button,
// // //                 backgroundColor: '#667eea'
// // //               }}
// // //             >
// // //               Create New Meeting
// // //             </button>
// // //           </div>
// // //           {isCreatingMeeting && meetingCode && (
// // //             <div style={styles.codeDisplay}>
// // //               <p style={styles.codeLabel}>Your Meeting Code:</p>
// // //               <p style={styles.codeText}>{meetingCode}</p>
// // //               <p style={styles.codeHint}>Share this code with others to join</p>
// // //             </div>
// // //           )}
// // //         </div>
// // //         <div style={styles.previewContainer}>
// // //           <video
// // //             ref={localVideoRef}
// // //             autoPlay
// // //             muted
// // //             playsInline
// // //             style={styles.previewVideo}
// // //           />
// // //         </div>
// // //       </div>
// // //     );
// // //   }

// // //   return (
// // //     <div style={styles.meetContainer}>
// // //       <PanelGroup
// // //         ref={panelGroupRef}
// // //         direction="horizontal"
// // //         autoSaveId="video-chat-layout"
// // //         style={{ height: '100vh', width: '100%' }}
// // //       >
// // //         <Panel
// // //           defaultSize={chatOpen ? 75 : 100}
// // //           minSize={50}
// // //           style={{
// // //             height: '100vh',
// // //             position: 'relative',
// // //             display: 'flex',
// // //             flexDirection: 'column',
// // //             overflow: 'hidden',
// // //             backgroundColor: '#000'
// // //           }}
// // //         >
// // //           <div style={styles.meetingInfo}>
// // //             Meeting Code: <strong>{meetingCode}</strong>
// // //           </div>
// // //           <div style={styles.controlsContainer}>
// // //             <button
// // //               onClick={handleVideo}
// // //               style={{
// // //                 ...styles.controlButton,
// // //                 backgroundColor: video ? '#4a9eff' : '#ff4444'
// // //               }}
// // //               title={video ? "Turn off camera" : "Turn on camera"}
// // //             >
// // //               {video ? "📹" : "📹̸"}
// // //             </button>
// // //             <button
// // //               onClick={handleAudio}
// // //               style={{
// // //                 ...styles.controlButton,
// // //                 backgroundColor: audio ? '#4a9eff' : '#ff4444'
// // //               }}
// // //               title={audio ? "Mute" : "Unmute"}
// // //             >
// // //               {audio ? "🎤" : "🎤̸"}
// // //             </button>
// // //             {screenAvailable && (
// // //               <button
// // //                 onClick={handleScreen}
// // //                 style={{
// // //                   ...styles.controlButton,
// // //                   backgroundColor: screen ? '#4a9eff' : '#555'
// // //                 }}
// // //                 title={screen ? "Stop sharing" : "Share screen"}
// // //               >
// // //                 {screen ? "🖥️✓" : "🖥️"}
// // //               </button>
// // //             )}
// // //             <button
// // //               onClick={handleEndCall}
// // //               style={{
// // //                 ...styles.controlButton,
// // //                 backgroundColor: '#ff4444'
// // //               }}
// // //               title="End call"
// // //             >
// // //               📞✕
// // //             </button>
// // //             <button
// // //               onClick={toggleChat}
// // //               style={{
// // //                 ...styles.controlButton,
// // //                 backgroundColor: '#555',
// // //                 position: 'relative'
// // //               }}
// // //               title="Chat"
// // //             >
// // //               💬
// // //               {newMessages > 0 && (
// // //                 <span style={styles.badge}>{newMessages > 99 ? '99+' : newMessages}</span>
// // //               )}
// // //             </button>
// // //           </div>
// // //           <div style={styles.videoGridContainer}>
// // //             {localVideoComponent}
// // //             {renderedVideos}
// // //           </div>
// // //         </Panel>
// // //         <PanelResizeHandle
// // //           style={{
// // //             width: '4px',
// // //             background: 'linear-gradient(to right, #444, transparent)',
// // //             cursor: 'col-resize',
// // //             zIndex: 10
// // //           }}
// // //         />
// // //         <Panel
// // //           defaultSize={chatOpen ? 25 : 0}
// // //           minSize={0}
// // //           maxSize={40}
// // //           style={{
// // //             height: '100vh',
// // //             display: chatOpen ? 'flex' : 'none',
// // //             flexDirection: 'column',
// // //             minWidth: chatOpen ? '300px' : '0px',
// // //             backgroundColor: '#1e1e1e',
// // //             borderLeft: '1px solid #333',
// // //             boxShadow: '-4px 0 12px rgba(0,0,0,0.4)',
// // //             zIndex: 2
// // //           }}
// // //         >
// // //           <div style={styles.chatPanel}>
// // //             <div style={styles.chatHeader}>
// // //               <h2 style={styles.chatTitle}>Chat</h2>
// // //               <button
// // //                 onClick={() => setChatOpen(false)}
// // //                 style={styles.closeButton}
// // //               >
// // //                 ✕
// // //               </button>
// // //             </div>
// // //             <div style={styles.messagesContainer}>
// // //               {messages.length === 0 ? (
// // //                 <p style={styles.noMessages}>No messages yet. Start the conversation!</p>
// // //               ) : (
// // //                 messages.map((item, index) => {
// // //                   const isSystem = item.sender === 'System';
// // //                   return (
// // //                     <div
// // //                       key={index}
// // //                       style={{
// // //                         ...styles.messageBox,
// // //                         maxWidth: isSystem ? '100%' : '80%',
// // //                         alignSelf: isSystem ? 'center' : 'flex-start',
// // //                         backgroundColor: isSystem ? '#4a5568' : '#2d3748',
// // //                         borderLeft: isSystem ? 'none' : `3px solid #4a9eff`,
// // //                         marginBottom: '10px'
// // //                       }}
// // //                     >
// // //                       {!isSystem && <p style={styles.messageSender}>{item.sender}</p>}
// // //                       <p style={styles.messageText}>{item.data}</p>
// // //                       {!isSystem && (
// // //                         <small style={styles.timestamp}>
// // //                           {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
// // //                         </small>
// // //                       )}
// // //                     </div>
// // //                   );
// // //                 })
// // //               )}
// // //             </div>
// // //             <div style={styles.chatInputContainer}>
// // //               <input
// // //                 type="text"
// // //                 value={message}
// // //                 onChange={e => setMessage(e.target.value)}
// // //                 onKeyPress={e => e.key === 'Enter' && sendMessage()}
// // //                 placeholder="Type a message..."
// // //                 style={styles.chatInput}
// // //                 autoFocus={chatOpen}
// // //               />
// // //               <button
// // //                 onClick={sendMessage}
// // //                 disabled={!message.trim()}
// // //                 style={{
// // //                   ...styles.sendButton,
// // //                   ...(message.trim() ? {} : styles.buttonDisabled)
// // //                 }}
// // //               >
// // //                 Send
// // //               </button>
// // //             </div>
// // //           </div>
// // //         </Panel>
// // //       </PanelGroup>
// // //     </div>
// // //   );
// // // }

// // // const styles = {
// // //   lobbyContainer: {
// // //     display: 'flex',
// // //     flexDirection: 'column',
// // //     alignItems: 'center',
// // //     justifyContent: 'center',
// // //     padding: '40px',
// // //     textAlign: 'center',
// // //     background: 'linear-gradient(135deg, #1a1a1a 0%, #2d3748 100%)',
// // //     minHeight: '100vh',
// // //     color: '#fff'
// // //   },
// // //   lobbyTitle: {
// // //     marginBottom: '30px',
// // //     fontSize: '32px',
// // //     fontWeight: 'bold',
// // //     background: 'linear-gradient(135deg, #4a9eff, #667eea)',
// // //     WebkitBackgroundClip: 'text',
// // //     WebkitTextFillColor: 'transparent'
// // //   },
// // //   inputContainer: {
// // //     margin: '20px auto',
// // //     maxWidth: '400px',
// // //     width: '100%'
// // //   },
// // //   input: {
// // //     width: '100%',
// // //     padding: '15px',
// // //     fontSize: '16px',
// // //     borderRadius: '12px',
// // //     border: '2px solid #4a5568',
// // //     backgroundColor: '#2d3748',
// // //     color: '#fff',
// // //     outline: 'none',
// // //     transition: 'border-color 0.3s'
// // //   },
// // //   meetingCodeSection: {
// // //     width: '100%',
// // //     maxWidth: '400px',
// // //     marginTop: '10px'
// // //   },
// // //   buttonGroup: {
// // //     display: 'flex',
// // //     gap: '10px',
// // //     marginTop: '20px'
// // //   },
// // //   button: {
// // //     flex: 1,
// // //     padding: '15px 20px',
// // //     fontSize: '16px',
// // //     fontWeight: 'bold',
// // //     color: '#fff',
// // //     border: 'none',
// // //     borderRadius: '12px',
// // //     cursor: 'pointer',
// // //     transition: 'all 0.3s',
// // //     boxShadow: '0 4px 15px rgba(74, 158, 255, 0.3)'
// // //   },
// // //   buttonDisabled: {
// // //     backgroundColor: '#4a5568',
// // //     cursor: 'not-allowed',
// // //     opacity: 0.6,
// // //     boxShadow: 'none'
// // //   },
// // //   codeDisplay: {
// // //     marginTop: '30px',
// // //     padding: '20px',
// // //     backgroundColor: 'rgba(74, 158, 255, 0.1)',
// // //     borderRadius: '12px',
// // //     border: '2px solid #4a9eff'
// // //   },
// // //   codeLabel: {
// // //     margin: '0 0 10px 0',
// // //     fontSize: '14px',
// // //     color: '#a0aec0'
// // //   },
// // //   codeText: {
// // //     margin: '0 0 10px 0',
// // //     fontSize: '28px',
// // //     fontWeight: 'bold',
// // //     color: '#4a9eff',
// // //     letterSpacing: '3px'
// // //   },
// // //   codeHint: {
// // //     margin: 0,
// // //     fontSize: '12px',
// // //     color: '#a0aec0',
// // //     fontStyle: 'italic'
// // //   },
// // //   previewContainer: {
// // //     marginTop: '30px',
// // //     display: 'flex',
// // //     justifyContent: 'center'
// // //   },
// // //   previewVideo: {
// // //     width: '100%',
// // //     maxWidth: '480px',
// // //     borderRadius: '16px',
// // //     backgroundColor: '#000',
// // //     boxShadow: '0 8px 32px rgba(0,0,0,0.6)'
// // //   },
// // //   meetContainer: {
// // //     position: 'relative',
// // //     height: '100vh',
// // //     backgroundColor: '#0f0f0f',
// // //     overflow: 'hidden'
// // //   },
// // //   meetingInfo: {
// // //     position: 'absolute',
// // //     top: '20px',
// // //     left: '20px',
// // //     backgroundColor: 'rgba(0,0,0,0.8)',
// // //     color: '#fff',
// // //     padding: '10px 20px',
// // //     borderRadius: '8px',
// // //     fontSize: '14px',
// // //     zIndex: 20,
// // //     backdropFilter: 'blur(10px)'
// // //   },
// // //   chatPanel: {
// // //     height: '100%',
// // //     display: 'flex',
// // //     flexDirection: 'column',
// // //     background: 'linear-gradient(to bottom, #1a1a1a, #2d3748)'
// // //   },
// // //   chatHeader: {
// // //     padding: '20px 24px',
// // //     borderBottom: '1px solid #4a5568',
// // //     display: 'flex',
// // //     justifyContent: 'space-between',
// // //     alignItems: 'center',
// // //     flexShrink: 0,
// // //     backgroundColor: 'rgba(0,0,0,0.1)'
// // //   },
// // //   chatTitle: {
// // //     margin: 0,
// // //     color: '#fff',
// // //     fontSize: '20px',
// // //     fontWeight: '600'
// // //   },
// // //   closeButton: {
// // //     background: 'rgba(255, 255, 255, 0.1)',
// // //     border: 'none',
// // //     color: '#fff',
// // //     fontSize: '20px',
// // //     cursor: 'pointer',
// // //     padding: '8px 12px',
// // //     borderRadius: '8px',
// // //     transition: 'all 0.3s',
// // //     width: '36px',
// // //     height: '36px',
// // //     display: 'flex',
// // //     alignItems: 'center',
// // //     justifyContent: 'center'
// // //   },
// // //   messagesContainer: {
// // //     flex: 1,
// // //     overflowY: 'auto',
// // //     padding: '20px 24px',
// // //     display: 'flex',
// // //     flexDirection: 'column',
// // //     gap: '12px',
// // //     WebkitOverflowScrolling: 'touch',
// // //     backgroundColor: 'rgba(0,0,0,0.05)'
// // //   },
// // //   noMessages: {
// // //     color: '#a0aec0',
// // //     textAlign: 'center',
// // //     marginTop: '20px',
// // //     fontStyle: 'italic',
// // //     fontSize: '16px'
// // //   },
// // //   messageBox: {
// // //     padding: '12px 16px',
// // //     borderRadius: '12px',
// // //     boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
// // //   },
// // //   messageSender: {
// // //     fontWeight: 'bold',
// // //     color: '#4a9eff',
// // //     margin: '0 0 4px 0',
// // //     fontSize: '14px'
// // //   },
// // //   messageText: {
// // //     color: '#e2e8f0',
// // //     margin: 0,
// // //     fontSize: '15px',
// // //     wordWrap: 'break-word',
// // //     lineHeight: '1.4'
// // //   },
// // //   timestamp: {
// // //     color: '#a0aec0',
// // //     fontSize: '12px',
// // //     marginTop: '6px',
// // //     display: 'block'
// // //   },
// // //   chatInputContainer: {
// // //     padding: '20px 24px',
// // //     borderTop: '1px solid #4a5568',
// // //     display: 'flex',
// // //     gap: '12px',
// // //     flexShrink: 0,
// // //     backgroundColor: 'rgba(0,0,0,0.1)'
// // //   },
// // //   chatInput: {
// // //     flex: 1,
// // //     padding: '12px 16px',
// // //     borderRadius: '20px',
// // //     border: '1px solid #4a5568',
// // //     backgroundColor: '#fff',
// // //     fontSize: '14px',
// // //     outline: 'none',
// // //     color: '#2d3748',
// // //     transition: 'border-color 0.3s'
// // //   },
// // //   sendButton: {
// // //     padding: '12px 24px',
// // //     background: 'linear-gradient(135deg, #4a9eff, #667eea)',
// // //     color: '#fff',
// // //     border: 'none',
// // //     borderRadius: '20px',
// // //     cursor: 'pointer',
// // //     fontWeight: 'bold',
// // //     fontSize: '14px',
// // //     transition: 'all 0.3s',
// // //     boxShadow: '0 2px 8px rgba(74, 158, 255, 0.3)',
// // //     minWidth: '80px'
// // //   },
// // //   controlsContainer: {
// // //     position: 'absolute',
// // //     bottom: '40px',
// // //     left: '50%',
// // //     transform: 'translateX(-50%)',
// // //     display: 'flex',
// // //     gap: '16px',
// // //     backgroundColor: 'rgba(0,0,0,0.85)',
// // //     padding: '16px 24px',
// // //     borderRadius: '50px',
// // //     zIndex: 20,
// // //     boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
// // //     backdropFilter: 'blur(10px)'
// // //   },
// // //   controlButton: {
// // //     width: '56px',
// // //     height: '56px',
// // //     borderRadius: '50%',
// // //     border: 'none',
// // //     cursor: 'pointer',
// // //     fontSize: '24px',
// // //     display: 'flex',
// // //     alignItems: 'center',
// // //     justifyContent: 'center',
// // //     transition: 'all 0.3s ease',
// // //     boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
// // //     position: 'relative'
// // //   },
// // //   badge: {
// // //     position: 'absolute',
// // //     top: '-4px',
// // //     right: '-4px',
// // //     backgroundColor: '#ff4444',
// // //     color: '#fff',
// // //     borderRadius: '50%',
// // //     width: '20px',
// // //     height: '20px',
// // //     display: 'flex',
// // //     alignItems: 'center',
// // //     justifyContent: 'center',
// // //     fontSize: '12px',
// // //     fontWeight: 'bold'
// // //   },
// // //   nameOverlay: {
// // //     position: 'absolute',
// // //     bottom: 0,
// // //     left: 0,
// // //     right: 0,
// // //     backgroundColor: 'rgba(0,0,0,0.8)',
// // //     color: '#fff',
// // //     padding: '8px 12px',
// // //     textAlign: 'center',
// // //     fontSize: '14px',
// // //     fontWeight: '600',
// // //     borderRadius: '0 0 12px 12px',
// // //     backdropFilter: 'blur(4px)'
// // //   },
// // //   videoGridContainer: {
// // //     position: 'relative',
// // //     flex: 1,
// // //     height: '100%',
// // //     display: 'flex',
// // //     flexWrap: 'wrap',
// // //     justifyContent: 'center',
// // //     alignContent: 'flex-start',
// // //     padding: '20px',
// // //     overflow: 'auto',
// // //     backgroundColor: '#000'
// // //   }
// // // };