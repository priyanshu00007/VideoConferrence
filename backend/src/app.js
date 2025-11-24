const express = require('express');
const app = express();
const server = require('http').createServer(app);
const io = require('socket.io')(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const roomChats = new Map();
const roomParticipants = new Map();
const participantNames = new Map();

io.on('connection', (socket) => {
  console.log(' New connection:', socket.id);

  socket.on('join-call', (roomUrl, username) => {
    const roomId = roomUrl;
    socket.join(roomId);
    socket.roomId = roomId;
    socket.username = username;

    if (!roomChats.has(roomId)) {
      roomChats.set(roomId, []);
    }
    if (!roomParticipants.has(roomId)) {
      roomParticipants.set(roomId, new Set());
    }
    if (!participantNames.has(roomId)) {
      participantNames.set(roomId, {});
    }

    roomParticipants.get(roomId).add(socket.id);
    
    const names = participantNames.get(roomId);
    names[socket.id] = username;
    participantNames.set(roomId, names);

    const clients = Array.from(io.sockets.adapter.rooms.get(roomId) || []);
    
    console.log(` ${username} (${socket.id}) joined room: ${roomId}`);
    console.log(` Current participants:`, names);
    
    const chatHistory = roomChats.get(roomId) || [];
    socket.emit('chat-history', chatHistory);

    socket.emit('all-participants', names);

    socket.to(roomId).emit('participant-name', socket.id, username);

    clients.forEach((clientId) => {
      io.to(clientId).emit('user-joined', socket.id, clients);
    });

    console.log(` Room ${roomId} now has ${clients.length} participants`);
  });

  socket.on('chat-message', (message, username) => {
    const roomId = socket.roomId;
    
    if (roomId && roomChats.has(roomId)) {
      const chatMessage = {
        data: message,
        sender: username,
        socketId: socket.id,
        timestamp: Date.now(),
        isPrivate: false
      };

      roomChats.get(roomId).push(chatMessage);
      io.to(roomId).emit('chat-message', message, username, socket.id);
      
      console.log(` [${roomId}] ${username}: ${message}`);
    }
  });

  socket.on('private-message', (message, senderName, targetSocketId, targetName) => {
    const roomId = socket.roomId;
    
    if (roomId) {
      console.log(` Private message from ${senderName} to ${targetName}: ${message}`);
      
      io.to(targetSocketId).emit('private-message', message, senderName, targetName, socket.id);
      socket.emit('private-message', message, senderName, targetName, socket.id);
    }
  });

  socket.on('signal', (toId, message) => {
    io.to(toId).emit('signal', socket.id, message);
  });

  socket.on('disconnect', () => {
    const roomId = socket.roomId;
    const username = socket.username;
    
    if (roomId) {
      console.log(` ${username} (${socket.id}) disconnected from room: ${roomId}`);
      
      if (roomParticipants.has(roomId)) {
        roomParticipants.get(roomId).delete(socket.id);
        
        if (participantNames.has(roomId)) {
          const names = participantNames.get(roomId);
          delete names[socket.id];
          participantNames.set(roomId, names);
          
          console.log(` Remaining participants:`, names);
        }
        
        if (roomParticipants.get(roomId).size === 0) {
          roomChats.delete(roomId);
          roomParticipants.delete(roomId);
          participantNames.delete(roomId);
          console.log(` Room ${roomId} is empty. All data deleted.`);
        }
      }

      socket.to(roomId).emit('user-left', socket.id);
    }
  });

  socket.on('leave-meeting', () => {
    const roomId = socket.roomId;
    const username = socket.username;
    
    if (roomId) {
      console.log(` ${username} (${socket.id}) manually left room: ${roomId}`);
      
      if (roomParticipants.has(roomId)) {
        roomParticipants.get(roomId).delete(socket.id);
        
        if (participantNames.has(roomId)) {
          const names = participantNames.get(roomId);
          delete names[socket.id];
          participantNames.set(roomId, names);
        }
        
        if (roomParticipants.get(roomId).size === 0) {
          roomChats.delete(roomId);
          roomParticipants.delete(roomId);
          participantNames.delete(roomId);
          console.log(` Room ${roomId} cleaned up after last participant left.`);
        }
      }

      socket.to(roomId).emit('user-left', socket.id);
      socket.leave(roomId);
      socket.roomId = null;
    }
  });

  socket.on('clear-chat-for-all', () => {
    const roomId = socket.roomId;
    if (roomId && roomChats.has(roomId)) {
      roomChats.set(roomId, []);
      io.to(roomId).emit('chat-cleared');
      console.log(` Chat cleared for room ${roomId}`);
    }
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(` Server running on port ${PORT}`);
});

// also working 
// const express = require('express');
// const app = express();
// const server = require('http').createServer(app);
// const io = require('socket.io')(server, {
//   cors: {
//     origin: "*",
//     methods: ["GET", "POST"]
//   }
// });

// // Store chat messages and participant names per room
// const roomChats = new Map();
// const roomParticipants = new Map();
// const participantNames = new Map(); // NEW: Store names

// io.on('connection', (socket) => {
//   console.log('New connection:', socket.id);

//   // Join a specific meeting room
//   socket.on('join-call', (roomUrl, username) => { // NEW: Accept username
//     const roomId = roomUrl;
//     socket.join(roomId);
//     socket.roomId = roomId;
//     socket.username = username; // NEW: Store username

//     // Initialize room data if it doesn't exist
//     if (!roomChats.has(roomId)) {
//       roomChats.set(roomId, []);
//     }
//     if (!roomParticipants.has(roomId)) {
//       roomParticipants.set(roomId, new Set());
//     }
//     if (!participantNames.has(roomId)) {
//       participantNames.set(roomId, {});
//     }

//     // Add participant to room
//     roomParticipants.get(roomId).add(socket.id);
    
//     // NEW: Store participant name
//     const names = participantNames.get(roomId);
//     names[socket.id] = username;
//     participantNames.set(roomId, names);

//     // Get all clients in the room
//     const clients = Array.from(io.sockets.adapter.rooms.get(roomId) || []);
    
//     // Send existing chat history to the new participant
//     const chatHistory = roomChats.get(roomId) || [];
//     socket.emit('chat-history', chatHistory);

//     // NEW: Send all participant names to the new user
//     socket.emit('all-participants', names);

//     // NEW: Broadcast new participant's name to everyone in the room
//     socket.to(roomId).emit('participant-name', socket.id, username);

//     // Notify all clients about the new participant
//     clients.forEach((clientId) => {
//       io.to(clientId).emit('user-joined', socket.id, clients);
//     });

//     console.log(`${username} (${socket.id}) joined room: ${roomId}`);
//     console.log(`Room ${roomId} now has ${clients.length} participants`);
//   });

//   // Handle chat messages - room-specific
//   socket.on('chat-message', (message, username) => {
//     const roomId = socket.roomId;
    
//     if (roomId && roomChats.has(roomId)) {
//       const chatMessage = {
//         data: message,
//         sender: username,
//         socketId: socket.id,
//         timestamp: Date.now()
//       };

//       // Store message in room's chat history
//       roomChats.get(roomId).push(chatMessage);

//       // Broadcast to all users in the same room only
//       io.to(roomId).emit('chat-message', message, username, socket.id);
      
//       console.log(`Message in room ${roomId}: ${username}: ${message}`);
//     }
//   });

//   // Handle WebRTC signaling - room-specific
//   socket.on('signal', (toId, message) => {
//     io.to(toId).emit('signal', socket.id, message);
//   });

//   // Handle disconnect
//   socket.on('disconnect', () => {
//     const roomId = socket.roomId;
    
//     if (roomId) {
//       // Remove participant from room
//       if (roomParticipants.has(roomId)) {
//         roomParticipants.get(roomId).delete(socket.id);
        
//         // Remove participant name
//         if (participantNames.has(roomId)) {
//           const names = participantNames.get(roomId);
//           delete names[socket.id];
//           participantNames.set(roomId, names);
//         }
        
//         // Check if room is empty
//         if (roomParticipants.get(roomId).size === 0) {
//           // Delete all chat history and names for this room
//           roomChats.delete(roomId);
//           roomParticipants.delete(roomId);
//           participantNames.delete(roomId);
//           console.log(`Room ${roomId} is empty. All data deleted.`);
//         }
//       }

//       // Notify others in the room
//       socket.to(roomId).emit('user-left', socket.id);
//       console.log(`${socket.id} left room: ${roomId}`);
//     }
//   });

//   // Manually leave meeting (explicit cleanup)
//   socket.on('leave-meeting', () => {
//     const roomId = socket.roomId;
    
//     if (roomId) {
//       // Remove participant
//       if (roomParticipants.has(roomId)) {
//         roomParticipants.get(roomId).delete(socket.id);
        
//         // Remove participant name
//         if (participantNames.has(roomId)) {
//           const names = participantNames.get(roomId);
//           delete names[socket.id];
//           participantNames.set(roomId, names);
//         }
        
//         // Clean up if last participant
//         if (roomParticipants.get(roomId).size === 0) {
//           roomChats.delete(roomId);
//           roomParticipants.delete(roomId);
//           participantNames.delete(roomId);
//           console.log(`Room ${roomId} cleaned up after last participant left.`);
//         }
//       }

//       socket.to(roomId).emit('user-left', socket.id);
//       socket.leave(roomId);
//       socket.roomId = null;
      
//       console.log(`${socket.id} manually left meeting ${roomId}`);
//     }
//   });
// });

// const PORT = process.env.PORT || 5000;
// server.listen(PORT, () => {
//   console.log(`Server running on port ${PORT}`);
// });

// // working
// // const express = require('express');
// // const app = express();
// // const server = require('http').createServer(app);
// // const io = require('socket.io')(server, {
// //   cors: {
// //     origin: "*",
// //     methods: ["GET", "POST"]
// //   }
// // });

// // // Store chat messages per room (temporary, in-memory)
// // const roomChats = new Map();
// // const roomParticipants = new Map();

// // io.on('connection', (socket) => {
// //   console.log('New connection:', socket.id);

// //   // Join a specific meeting room
// //   socket.on('join-call', (roomUrl) => {
// //     const roomId = roomUrl; // Use meeting URL as room ID
// //     socket.join(roomId);
// //     socket.roomId = roomId;

// //     // Initialize room data if it doesn't exist
// //     if (!roomChats.has(roomId)) {
// //       roomChats.set(roomId, []);
// //     }
// //     if (!roomParticipants.has(roomId)) {
// //       roomParticipants.set(roomId, new Set());
// //     }

// //     // Add participant to room
// //     roomParticipants.get(roomId).add(socket.id);

// //     // Get all clients in the room
// //     const clients = Array.from(io.sockets.adapter.rooms.get(roomId) || []);
    
// //     // Send existing chat history to the new participant
// //     const chatHistory = roomChats.get(roomId) || [];
// //     socket.emit('chat-history', chatHistory);

// //     // Notify all clients about the new participant
// //     clients.forEach((clientId) => {
// //       io.to(clientId).emit('user-joined', socket.id, clients);
// //     });

// //     console.log(`${socket.id} joined room: ${roomId}`);
// //     console.log(`Room ${roomId} now has ${clients.length} participants`);
// //   });

// //   // Handle chat messages - room-specific
// //   socket.on('chat-message', (message, username) => {
// //     const roomId = socket.roomId;
    
// //     if (roomId && roomChats.has(roomId)) {
// //       const chatMessage = {
// //         data: message,
// //         sender: username,
// //         socketId: socket.id,
// //         timestamp: Date.now()
// //       };

// //       // Store message in room's chat history
// //       roomChats.get(roomId).push(chatMessage);

// //       // Broadcast to all users in the same room only
// //       io.to(roomId).emit('chat-message', message, username, socket.id);
      
// //       console.log(`Message in room ${roomId}: ${username}: ${message}`);
// //     }
// //   });

// //   // Handle WebRTC signaling - room-specific
// //   socket.on('signal', (toId, message) => {
// //     io.to(toId).emit('signal', socket.id, message);
// //   });

// //   // Handle disconnect
// //   socket.on('disconnect', () => {
// //     const roomId = socket.roomId;
    
// //     if (roomId) {
// //       // Remove participant from room
// //       if (roomParticipants.has(roomId)) {
// //         roomParticipants.get(roomId).delete(socket.id);
        
// //         // Check if room is empty
// //         if (roomParticipants.get(roomId).size === 0) {
// //           // Delete all chat history for this room
// //           roomChats.delete(roomId);
// //           roomParticipants.delete(roomId);
// //           console.log(`Room ${roomId} is empty. Chat history deleted.`);
// //         }
// //       }

// //       // Notify others in the room
// //       socket.to(roomId).emit('user-left', socket.id);
// //       console.log(`${socket.id} left room: ${roomId}`);
// //     }
// //   });

// //   // Manually leave meeting (explicit cleanup)
// //   socket.on('leave-meeting', () => {
// //     const roomId = socket.roomId;
    
// //     if (roomId) {
// //       // Remove participant
// //       if (roomParticipants.has(roomId)) {
// //         roomParticipants.get(roomId).delete(socket.id);
        
// //         // Clean up if last participant
// //         if (roomParticipants.get(roomId).size === 0) {
// //           roomChats.delete(roomId);
// //           roomParticipants.delete(roomId);
// //           console.log(`Room ${roomId} cleaned up after last participant left.`);
// //         }
// //       }

// //       socket.to(roomId).emit('user-left', socket.id);
// //       socket.leave(roomId);
// //       socket.roomId = null;
      
// //       console.log(`${socket.id} manually left meeting ${roomId}`);
// //     }
// //   });
// // });

// // const PORT = process.env.PORT || 5000;
// // server.listen(PORT, () => {
// //   console.log(`Server running on port ${PORT}`);
// // });

// // // const express = require("express");
// // // const http = require("http");
// // // const socketIo = require("socket.io");
// // // const cors = require("cors");

// // // const app = express();
// // // app.use(cors());

// // // const server = http.createServer(app);
// // // const io = socketIo(server, {
// // //   cors: {
// // //     origin: "*",
// // //     methods: ["GET", "POST"],
// // //   },
// // // });

// // // const rooms = {}; // Store room data: { roomId: [{ userId, username, socketId }] }

// // // io.on("connection", (socket) => {
// // //   console.log(`User connected: ${socket.id}`);

// // //   // User joins a room
// // //   socket.on("join-room", ({ roomId, username }) => {
// // //     socket.join(roomId);
    
// // //     if (!rooms[roomId]) {
// // //       rooms[roomId] = [];
// // //     }

// // //     // Get all existing users in the room
// // //     const usersInRoom = rooms[roomId].map((user) => ({
// // //       userId: user.socketId,
// // //       username: user.username,
// // //     }));

// // //     // Send existing users to the new user
// // //     socket.emit("all-users", usersInRoom);

// // //     // Add new user to room
// // //     rooms[roomId].push({
// // //       socketId: socket.id,
// // //       username,
// // //     });

// // //     console.log(`${username} joined room ${roomId}`);
// // //     console.log(`Room ${roomId} now has ${rooms[roomId].length} users`);
// // //   });

// // //   // Handle WebRTC offer
// // //   socket.on("offer", ({ target, caller, offer }) => {
// // //     const callerData = Object.values(rooms)
// // //       .flat()
// // //       .find((user) => user.socketId === caller);
    
// // //     io.to(target).emit("offer", {
// // //       offer,
// // //       caller,
// // //       username: callerData?.username || "Unknown",
// // //     });
// // //   });

// // //   // Handle WebRTC answer
// // //   socket.on("answer", ({ target, caller, answer }) => {
// // //     io.to(target).emit("answer", { answer, caller });
// // //   });

// // //   // Handle ICE candidates
// // //   socket.on("ice-candidate", ({ target, candidate }) => {
// // //     io.to(target).emit("ice-candidate", {
// // //       candidate,
// // //       caller: socket.id,
// // //     });
// // //   });

// // //   // Handle chat messages
// // //   socket.on("chat-message", ({ roomId, messageData }) => {
// // //     socket.to(roomId).emit("chat-message", messageData);
// // //   });

// // //   // Handle disconnect
// // //   socket.on("disconnect", () => {
// // //     console.log(`User disconnected: ${socket.id}`);
    
// // //     // Remove user from all rooms
// // //     for (const roomId in rooms) {
// // //       rooms[roomId] = rooms[roomId].filter((user) => user.socketId !== socket.id);
      
// // //       // Notify other users in the room
// // //       socket.to(roomId).emit("user-left", socket.id);
      
// // //       // Clean up empty rooms
// // //       if (rooms[roomId].length === 0) {
// // //         delete rooms[roomId];
// // //       }
// // //     }
// // //   });
// // // });

// // // const PORT = process.env.PORT || 5000;
// // // server.listen(PORT, () => {
// // //   console.log(`Signaling server running on port ${PORT}`);
// // // });

// // // // import dotenv from "dotenv";
// // // // dotenv.config();
// // // // import express from "express";
// // // // import { createServer } from "node:http";

// // // // import { Server } from "socket.io";

// // // // import mongoose from "mongoose";
// // // // import { connectToSocket } from "./controllers/socketManager.js";

// // // // import cors from "cors";
// // // // import userRoutes from "./routes/users.routes.js";

// // // // const app = express();
// // // // const server = createServer(app);
// // // // const io = connectToSocket(server);

// // // // app.set("port", process.env.PORT || 8000);
// // // // app.use(cors());
// // // // app.use(express.json({ limit: "40kb" }));
// // // // app.use(express.urlencoded({ limit: "40kb", extended: true }));

// // // // app.use("/api/v1/users", userRoutes);

// // // // const start = async () => {
// // // //   app.set("mongo_user");
// // // //   const connectionDb = await mongoose.connect(
// // // //     "mongodb+srv://imdigitalashish:imdigitalashish@cluster0.cujabk4.mongodb.net/"
// // // //   );

// // // //   console.log(`MONGO Connected DB HOst: ${connectionDb.connection.host}`);
// // // //   server.listen(app.get("port"), () => {
// // // //     console.log("LISTENIN ON PORT 8000");
// // // //   });
// // // // };

// // // // start();
// // // // // // server.js
// // // // // import express from "express";
// // // // // import { createServer } from "http";
// // // // // import { Server } from "socket.io";
// // // // // import { ExpressPeerServer } from "peer";
// // // // // import path from "path";
// // // // // import { fileURLToPath } from "url";
// // // // // import { v4 as uuidv4 } from "uuid";
// // // // // import url from "url";

// // // // // const __filename = fileURLToPath(import.meta.url);
// // // // // const __dirname = path.dirname(__filename);

// // // // // const app = express();
// // // // // const server = createServer(app);
// // // // // const io = new Server(server);
// // // // // const peerServer = ExpressPeerServer(server, { debug: true });

// // // // // app.use("/peerjs", peerServer);
// // // // // app.use(express.static(path.join(__dirname, "public")));

// // // // // app.get("/", (req, res) => {
// // // // //   res.sendFile(path.join(__dirname, "public", "index.html"));
// // // // // });

// // // // // app.get("/join", (req, res) => {
// // // // //   res.redirect(
// // // // //     url.format({
// // // // //       pathname: `/join/${uuidv4()}`,
// // // // //       query: req.query,
// // // // //     })
// // // // //   );
// // // // // });

// // // // // app.get("/joinold", (req, res) => {
// // // // //   res.redirect(
// // // // //     url.format({
// // // // //       pathname: req.query.meeting_id,
// // // // //       query: req.query,
// // // // //     })
// // // // //   );
// // // // // });

// // // // // io.on("connection", (socket) => {
// // // // //   socket.on("join-room", (roomId, id, myname) => {
// // // // //     socket.join(roomId);
// // // // //     socket.to(roomId).emit("user-connected", id, myname);

// // // // //     socket.on("messagesend", (message) => {
// // // // //       io.to(roomId).emit("createMessage", message);
// // // // //     });

// // // // //     socket.on("tellName", (myname) => {
// // // // //       socket.to(roomId).emit("AddName", myname);
// // // // //     });

// // // // //     socket.on("disconnect", () => {
// // // // //       socket.to(roomId).emit("user-disconnected", id);
// // // // //     });
// // // // //   });
// // // // // });

// // // // // server.listen(process.env.PORT || 3030, () =>
// // // // //   console.log("✅ Server running on port 3030")
// // // // // );

// // // // // // const express = require('express');
// // // // // // const http = require('http');
// // // // // // const { Server } = require('socket.io');

// // // // // // // Initialize Express and HTTP server
// // // // // // const app = express();
// // // // // // const server = http.createServer(app);

// // // // // // // Initialize Socket.IO server
// // // // // // // NOTE: CORS is configured to allow connections from any client origin for simplicity
// // // // // // const io = new Server(server, {
// // // // // //     cors: {
// // // // // //         origin: "*", 
// // // // // //         methods: ["GET", "POST"]
// // // // // //     }
// // // // // // });

// // // // // // // Store room information (optional, but good for tracking)
// // // // // // const roomState = new Map(); // room_id -> Set of user_ids

// // // // // // // --- Socket.IO Event Handlers ---

// // // // // // io.on('connection', (socket) => {
// // // // // //     console.log(`User connected: ${socket.id}`);

// // // // // //     // [1] User attempts to join a specific room
// // // // // //     socket.on('join-room', (roomId, userId) => {
// // // // // //         // Store user and room info on the socket
// // // // // //         socket.join(roomId);
// // // // // //         socket.data.roomId = roomId;
// // // // // //         socket.data.userId = userId;

// // // // // //         // Track room state
// // // // // //         if (!roomState.has(roomId)) {
// // // // // //             roomState.set(roomId, new Set());
// // // // // //         }
// // // // // //         roomState.get(roomId).add(userId);

// // // // // //         // Notify existing users in the room that a new user has connected
// // // // // //         // Emit 'user-connected' to all OTHERS in the room (socket.to(roomId))
// // // // // //         socket.to(roomId).emit('user-connected', userId);

// // // // // //         // Notify the new user of all existing users in the room
// // // // // //         const existingUsers = Array.from(io.sockets.adapter.rooms.get(roomId) || [])
// // // // // //             .filter(id => id !== socket.id) // Exclude the current socket
// // // // // //             .map(socketId => io.sockets.sockets.get(socketId)?.data.userId) // Get their stored userId
// // // // // //             .filter(id => id); // Filter out any undefined userIds

// // // // // //         // Send the list of all current peer IDs (for the new user to initiate connections)
// // // // // //         socket.emit('existing-users', existingUsers);

// // // // // //         // Broadcast a chat notification
// // // // // //         io.to(roomId).emit('chat-message', {
// // // // // //             id: 'System',
// // // // // //             text: `${userId} has joined the meeting.`,
// // // // // //             type: 'system'
// // // // // //         });

// // // // // //         console.log(`User ${userId} joined room ${roomId}`);
// // // // // //     });

// // // // // //     // [2] WebRTC Signaling Relay: ICE candidates or SDP offers/answers
// // // // // //     socket.on('webrtc-signal', (data) => {
// // // // // //         const { targetId, signal } = data;
// // // // // //         // Forward the signal directly to the intended recipient peer
// // // // // //         // The targetId here is the actual unique userId, not the socket.id
// // // // // //         const targetSocket = Array.from(io.sockets.sockets.values()).find(s => s.data.userId === targetId);

// // // // // //         if (targetSocket) {
// // // // // //             targetSocket.emit('webrtc-signal', {
// // // // // //                 senderId: socket.data.userId,
// // // // // //                 signal: signal
// // // // // //             });
// // // // // //             // console.log(`Relaying signal from ${socket.data.userId} to ${targetId}`);
// // // // // //         }
// // // // // //     });

// // // // // //     // [3] Chat Message Relay
// // // // // //     socket.on('send-chat-message', (message) => {
// // // // // //         const { roomId, userId } = socket.data;
// // // // // //         if (roomId && userId) {
// // // // // //             // Broadcast message to all in the room, including the sender
// // // // // //             io.to(roomId).emit('chat-message', {
// // // // // //                 id: userId,
// // // // // //                 text: message,
// // // // // //                 type: 'user',
// // // // // //                 timestamp: Date.now()
// // // // // //             });
// // // // // //             console.log(`[Chat] ${userId} in ${roomId}: ${message}`);
// // // // // //         }
// // // // // //     });

// // // // // //     // [4] User disconnects
// // // // // //     socket.on('disconnect', () => {
// // // // // //         const { roomId, userId } = socket.data;

// // // // // //         if (roomId && userId) {
// // // // // //             // Remove user from room state tracking
// // // // // //             if (roomState.has(roomId)) {
// // // // // //                 roomState.get(roomId).delete(userId);
// // // // // //                 if (roomState.get(roomId).size === 0) {
// // // // // //                     roomState.delete(roomId);
// // // // // //                 }
// // // // // //             }
            
// // // // // //             // Notify other users that this peer has left
// // // // // //             socket.to(roomId).emit('user-disconnected', userId);

// // // // // //             // Broadcast a chat notification
// // // // // //             socket.to(roomId).emit('chat-message', {
// // // // // //                 id: 'System',
// // // // // //                 text: `${userId} has left the meeting.`,
// // // // // //                 type: 'system'
// // // // // //             });

// // // // // //             console.log(`User ${userId} disconnected from room ${roomId}`);
// // // // // //         }
// // // // // //         console.log(`User disconnected: ${socket.id}`);
// // // // // //     });
// // // // // // });

// // // // // // // Set the port
// // // // // // const PORT = process.env.PORT || 3001;

// // // // // // // Start the server
// // // // // // server.listen(PORT, () => {
// // // // // //     console.log(`Server is running on port ${PORT}`);
// // // // // //     console.log(`Socket.IO signaling is ready.`);
// // // // // // });

// // // // // // // Simple Express route for health check
// // // // // // app.get('/', (req, res) => {
// // // // // //     res.send('Video Meeting Server is running.');
// // // // // // });
// // // // // // // import express from "express";
// // // // // // // import { createServer } from "node:http";

// // // // // // // import { Server } from "socket.io";

// // // // // // // import mongoose from "mongoose";
// // // // // // // import { connectToSocket } from "./controllers/socketManager.js";

// // // // // // // import cors from "cors";
// // // // // // // import userRoutes from "./routes/users.routes.js";

// // // // // // // const app = express();
// // // // // // // const server = createServer(app);
// // // // // // // const io = connectToSocket(server);


// // // // // // // app.set("port", (process.env.PORT || 8000))
// // // // // // // app.use(cors());
// // // // // // // app.use(express.json({ limit: "40kb" }));
// // // // // // // app.use(express.urlencoded({ limit: "40kb", extended: true }));

// // // // // // // app.use("/api/v1/users", userRoutes);

// // // // // // // const start = async () => {
// // // // // // //     app.set("mongo_user")
// // // // // // //     const connectionDb = await mongoose.connect("mongodb+srv://imdigitalashish:imdigitalashish@cluster0.cujabk4.mongodb.net/")

// // // // // // //     console.log(`MONGO Connected DB HOst: ${connectionDb.connection.host}`)
// // // // // // //     server.listen(app.get("port"), () => {
// // // // // // //         console.log("LISTENIN ON PORT 8000")
// // // // // // //     });



// // // // // // // }



// // // // // // // start();