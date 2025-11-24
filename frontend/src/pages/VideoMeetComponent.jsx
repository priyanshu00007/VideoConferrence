// components/VideoMeetComponent.jsx
import React, { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import io from "socket.io-client";
import { People as PeopleIcon } from "@mui/icons-material";
import LobbyScreen from "./LobbyScreen";
import VideoGrid from "./VideoGrid";
import VideoControls from "./VideoControls";
import ChatPanel from "./ChatPanel";
import ParticipantsPanel from "./ParticipantsPanel";
import styles from "../styles/videoComponent.module.css";
import server from "../environment";

const server_url = server;
let connections = {};

const peerConfigConnections = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

// ==================== UTILITY FUNCTIONS ====================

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
  allKeys.forEach((key) => {
    if (key.startsWith("meeting_chat_")) {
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

  console.log("Meeting storage cleared");
};

// Save messages to localStorage
const saveChatToStorage = (messages) => {
  const storageKey = getStorageKey();
  const data = {
    messages,
    timestamp: Date.now(),
    meetingId: getMeetingId(),
  };

  try {
    localStorage.setItem(storageKey, JSON.stringify(data));
  } catch (e) {
    console.error("Failed to save chat to localStorage:", e);
    if (e.name === "QuotaExceededError") {
      clearMeetingStorage();
      try {
        localStorage.setItem(storageKey, JSON.stringify(data));
      } catch (retryError) {
        console.error("Still failed after cleanup:", retryError);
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
    console.error("Failed to load chat from localStorage:", e);
  }

  return [];
};

// Create black/silent stream when video/audio is off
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

// ==================== MAIN COMPONENT ====================

export default function VideoMeetComponent() {
  // ==================== REFS ====================
  const socketRef = useRef();
  const socketIdRef = useRef();
  const localVideoref = useRef();
  const isCleanedUp = useRef(false);
  const videoRef = useRef([]);

  // ==================== STATES ====================
  const [videoAvailable, setVideoAvailable] = useState(true);
  const [audioAvailable, setAudioAvailable] = useState(true);
  const [video, setVideo] = useState(false);
  const [audio, setAudio] = useState(false);
  const [screen, setScreen] = useState(false);
  const [screenAvailable, setScreenAvailable] = useState(false);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [newMessages, setNewMessages] = useState(0);
  const [askForUsername, setAskForUsername] = useState(true);
  const [username, setUsername] = useState("");
  const [videos, setVideos] = useState([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [pinnedVideos, setPinnedVideos] = useState([]);
  const [participantNames, setParticipantNames] = useState({});
  const [privateMessageTarget, setPrivateMessageTarget] = useState(null);
  const [showModal, setModal] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);

  const routeTo = useNavigate();

  // ==================== INITIALIZATION ====================

  useEffect(() => {
    checkPermissions();

    console.log("Initializing new meeting...");
    clearMeetingStorage();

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

    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("visibilitychange", handleVisibilityChange);

      if (!isCleanedUp.current) {
        cleanupMeeting();
        isCleanedUp.current = true;
      }
    };
  }, []);

  // Auto-save messages
  useEffect(() => {
    if (messages.length > 0) {
      saveChatToStorage(messages);
    }
  }, [messages]);

  // ==================== PERMISSION CHECK ====================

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

  // ==================== MEDIA HANDLING ====================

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

  // ==================== SOCKET CONNECTION ====================

  const connectToSocketServer = () => {
    socketRef.current = io.connect(server_url, { secure: false });

    socketRef.current.on("signal", gotMessageFromServer);

    socketRef.current.on("connect", () => {
      socketRef.current.emit("join-call", window.location.href, username);
      socketIdRef.current = socketRef.current.id;

      const savedMessages = loadChatFromStorage();
      if (savedMessages.length > 0) {
        setMessages(savedMessages);
        console.log(`Restored ${savedMessages.length} messages from localStorage`);
      }

      socketRef.current.on("chat-history", (history) => {
        const mergedMessages = [...savedMessages, ...history];
        const uniqueMessages = mergedMessages.filter(
          (msg, index, self) =>
            index ===
            self.findIndex(
              (m) =>
                m.data === msg.data &&
                m.sender === msg.sender &&
                m.timestamp === msg.timestamp
            )
        );
        setMessages(uniqueMessages);
        console.log(`Loaded chat history: ${uniqueMessages.length} messages`);
      });

      socketRef.current.on("chat-message", addMessage);
      socketRef.current.on("private-message", addPrivateMessage);

      socketRef.current.on("participant-name", (socketId, name) => {
        setParticipantNames((prev) => ({
          ...prev,
          [socketId]: name,
        }));
        console.log(`Received name for ${socketId}: ${name}`);
      });

      socketRef.current.on("all-participants", (participants) => {
        setParticipantNames(participants);
        console.log("Received all participants:", participants);
      });

      socketRef.current.on("user-left", (id) => {
        setVideos((videos) => videos.filter((video) => video.socketId !== id));
        setPinnedVideos((pinned) => pinned.filter((pinnedId) => pinnedId !== id));
        setParticipantNames((prev) => {
          const updated = { ...prev };
          delete updated[id];
          return updated;
        });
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
                JSON.stringify({ ice: event.candidate })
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

      if (signal.ice) {
        connections[fromId]
          .addIceCandidate(new RTCIceCandidate(signal.ice))
          .catch((e) => console.log(e));
      }
    }
  };

  // ==================== MESSAGE HANDLING ====================

  const addMessage = useCallback((data, sender, socketIdSender) => {
    const newMessage = {
      sender: sender,
      data: data,
      socketId: socketIdSender,
      timestamp: Date.now(),
      isPrivate: false,
    };

    setMessages((prevMessages) => [...prevMessages, newMessage]);

    if (socketIdSender !== socketIdRef.current) {
      setNewMessages((prev) => prev + 1);
    }
  }, []);

  const addPrivateMessage = useCallback((data, sender, recipient, senderSocketId) => {
    const newMessage = {
      sender: sender,
      recipient: recipient,
      data: data,
      socketId: senderSocketId,
      timestamp: Date.now(),
      isPrivate: true,
    };

    setMessages((prevMessages) => [...prevMessages, newMessage]);

    if (senderSocketId !== socketIdRef.current) {
      setNewMessages((prev) => prev + 1);
    }
  }, []);

  const handleSendMessage = useCallback(() => {
    if (message.trim() && socketRef.current) {
      if (privateMessageTarget) {
        socketRef.current.emit(
          "private-message",
          message,
          username,
          privateMessageTarget.socketId,
          privateMessageTarget.name
        );
        setPrivateMessageTarget(null);
      } else {
        socketRef.current.emit("chat-message", message, username);
      }
      setMessage("");
    }
  }, [message, username, privateMessageTarget]);

  const handleClearChat = useCallback(() => {
    if (showClearConfirm) {
      setMessages([]);
      clearMeetingStorage();

      if (socketRef.current) {
        socketRef.current.emit("clear-chat-for-all");
      }

      console.log("Chat cleared successfully");
      setShowClearConfirm(false);
    } else {
      setShowClearConfirm(true);
      setTimeout(() => setShowClearConfirm(false), 3000);
    }
  }, [showClearConfirm]);

  // ==================== EVENT HANDLERS ====================

  const handleConnect = useCallback(() => {
    if (username.trim()) {
      setIsConnecting(true);
      setAskForUsername(false);
      getMedia();
    }
  }, [username]);

  const handleToggleVideo = useCallback(() => {
    setVideo((prev) => !prev);
  }, []);

  const handleToggleAudio = useCallback(() => {
    setAudio((prev) => !prev);
  }, []);

  const handleToggleScreen = useCallback(() => {
    setScreen((prev) => {
      if (!prev) {
        setVideo(false);
        setAudio(false);
      }
      return !prev;
    });
  }, []);

  const handleToggleChat = useCallback(() => {
    setModal((prev) => {
      if (!prev) {
        setNewMessages(0);
      }
      return !prev;
    });
  }, []);

  const handleTogglePin = useCallback((socketId) => {
    setPinnedVideos((prev) =>
      prev.includes(socketId) ? prev.filter((id) => id !== socketId) : [...prev, socketId]
    );
  }, []);

  const handlePrivateMessage = useCallback((socketId, name) => {
    setPrivateMessageTarget({ socketId, name });
    setModal(true);
  }, []);

  const cleanupMeeting = useCallback(() => {
    setMessages([]);
    clearMeetingStorage();

    if (socketRef.current) {
      socketRef.current.emit("leave-meeting");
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

  // ==================== EFFECTS FOR MEDIA ====================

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

  // ==================== RENDER ====================

  if (askForUsername) {
    return (
      <LobbyScreen
        username={username}
        setUsername={setUsername}
        onConnect={handleConnect}
        isConnecting={isConnecting}
        videoAvailable={videoAvailable}
        audioAvailable={audioAvailable}
        localVideoRef={localVideoref}
      />
    );
  }

  return (
    <div className={styles.meetVideoContainer}>
      {/* Participant Count Badge */}
      <div
        className={styles.participantBadge}
        onClick={() => setShowParticipants(true)}
        title="View participants"
      >
        <PeopleIcon fontSize="small" />
        <span>
          {videos.length + 1} Participant{videos.length !== 0 ? "s" : ""}
        </span>
      </div>

      {/* Video Grid */}
      <VideoGrid
        localVideoRef={localVideoref}
        username={username}
        videos={videos}
        pinnedVideos={pinnedVideos}
        participantNames={participantNames}
        isScreenSharing={screen}
        onTogglePin={handleTogglePin}
        onPrivateMessage={handlePrivateMessage}
      />

      {/* Chat Panel */}
      {showModal && (
        <ChatPanel
          messages={messages}
          username={username}
          message={message}
          setMessage={setMessage}
          onSendMessage={handleSendMessage}
          onClose={handleToggleChat}
          onClearChat={handleClearChat}
          showClearConfirm={showClearConfirm}
          privateMessageTarget={privateMessageTarget}
          onCancelPrivateMessage={() => setPrivateMessageTarget(null)}
        />
      )}

      {/* Participants Panel */}
      <ParticipantsPanel
        open={showParticipants}
        onClose={() => setShowParticipants(false)}
        participants={participantNames}
        currentUsername={username}
        currentSocketId={socketIdRef.current}
        onPrivateMessage={handlePrivateMessage}
      />

      {/* Video Controls */}
      <VideoControls
        video={video}
        audio={audio}
        screen={screen}
        screenAvailable={screenAvailable}
        newMessages={newMessages}
        onToggleVideo={handleToggleVideo}
        onToggleAudio={handleToggleAudio}
        onToggleScreen={handleToggleScreen}
        onToggleChat={handleToggleChat}
        onEndCall={handleEndCall}
      />
    </div>
  );
}