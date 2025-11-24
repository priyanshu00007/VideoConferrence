np
// 
// controllers/socketManager.js
// import { Server } from "socket.io";

// let io;

// // Store active rooms and their participants
// const rooms = new Map();
// const usernames = new Map();

// export const connectToSocket = (server) => {
//     io = new Server(server, {
//         cors: {
//             origin: "*",
//             methods: ["GET", "POST"],
//             credentials: true
//         },
//         transports: ['websocket', 'polling']
//     });

//     io.on("connection", (socket) => {
//         console.log(`✅ New connection: ${socket.id}`);

//         // Handle user joining a call
//         socket.on("join-call", (roomId) => {
//             console.log(`👤 ${socket.id} attempting to join room: ${roomId}`);
            
//             socket.join(roomId);

//             // Initialize room if it doesn't exist
//             if (!rooms.has(roomId)) {
//                 rooms.set(roomId, new Set());
//             }

//             const roomParticipants = rooms.get(roomId);
//             const existingUsers = Array.from(roomParticipants);

//             console.log(`📊 Room ${roomId} has ${existingUsers.length} existing users`);

//             // Send existing users to the new joiner
//             socket.emit('all-users', existingUsers);

//             // Add new user to room
//             roomParticipants.add(socket.id);

//             // Notify all OTHER users in the room about new user
//             socket.to(roomId).emit('user-joined', socket.id, Array.from(roomParticipants));

//             console.log(`✅ ${socket.id} joined room ${roomId}. Total participants: ${roomParticipants.size}`);
//         });

//         // Handle WebRTC signaling
//         socket.on("signal", (toId, message) => {
//             console.log(`📡 Signal from ${socket.id} to ${toId}`);
//             io.to(toId).emit('signal', socket.id, message);
//         });

//         // Handle username setting
//         socket.on("username", (username) => {
//             console.log(`👤 ${socket.id} set username: ${username}`);
//             usernames.set(socket.id, username);
            
//             // Find which room the socket is in
//             const userRooms = Array.from(socket.rooms);
//             const roomId = userRooms.find(room => room !== socket.id);
            
//             if (roomId) {
//                 // Broadcast username to all users in the room
//                 io.to(roomId).emit('username-update', socket.id, username);
//             }
//         });

//         // Handle chat messages
//         socket.on("chat-message", (message, username) => {
//             console.log(`💬 Chat from ${username} (${socket.id}): ${message}`);
            
//             // Find which room the socket is in
//             const userRooms = Array.from(socket.rooms);
//             const roomId = userRooms.find(room => room !== socket.id);
            
//             if (roomId) {
//                 // Broadcast to ALL users in the room
//                 io.to(roomId).emit('chat-message', message, username);
//                 console.log(`✅ Broadcast message to room ${roomId}`);
//             }
//         });

//         // Handle video toggle
//         socket.on("video-toggle", (data) => {
//             console.log(`📹 Video toggle from ${socket.id}:`, data);
            
//             const userRooms = Array.from(socket.rooms);
//             const roomId = userRooms.find(room => room !== socket.id);
            
//             if (roomId) {
//                 socket.to(roomId).emit('video-toggle', data);
//             }
//         });

//         // Handle audio toggle
//         socket.on("audio-toggle", (data) => {
//             console.log(`🎤 Audio toggle from ${socket.id}:`, data);
            
//             const userRooms = Array.from(socket.rooms);
//             const roomId = userRooms.find(room => room !== socket.id);
            
//             if (roomId) {
//                 socket.to(roomId).emit('audio-toggle', data);
//             }
//         });

//         // Handle disconnection
//         socket.on("disconnect", () => {
//             console.log(`❌ User disconnected: ${socket.id}`);
            
//             // Find and clean up from all rooms
//             rooms.forEach((participants, roomId) => {
//                 if (participants.has(socket.id)) {
//                     participants.delete(socket.id);
                    
//                     // Notify others in the room
//                     socket.to(roomId).emit('user-left', socket.id);
                    
//                     console.log(`🚪 ${socket.id} left room ${roomId}. Remaining: ${participants.size}`);
                    
//                     // Clean up empty rooms
//                     if (participants.size === 0) {
//                         rooms.delete(roomId);
//                         console.log(`🗑️ Removed empty room: ${roomId}`);
//                     }
//                 }
//             });

//             // Remove username
//             usernames.delete(socket.id);
//         });

//         // Handle explicit leave
//         socket.on("leave-call", (roomId) => {
//             console.log(`🚪 ${socket.id} leaving room: ${roomId}`);
            
//             socket.leave(roomId);
            
//             if (rooms.has(roomId)) {
//                 const participants = rooms.get(roomId);
//                 participants.delete(socket.id);
                
//                 // Notify others
//                 socket.to(roomId).emit('user-left', socket.id);
                
//                 // Clean up empty room
//                 if (participants.size === 0) {
//                     rooms.delete(roomId);
//                 }
//             }
            
//             usernames.delete(socket.id);
//         });

//         // Error handling
//         socket.on("error", (error) => {
//             console.error(`❌ Socket error for ${socket.id}:`, error);
//         });
//     });

//     // Periodic cleanup of stale connections
//     setInterval(() => {
//         const now = Date.now();
//         rooms.forEach((participants, roomId) => {
//             if (participants.size === 0) {
//                 rooms.delete(roomId);
//                 console.log(`🧹 Cleaned up empty room: ${roomId}`);
//             }
//         });
//     }, 60000); // Every minute

//     console.log("🚀 Socket.IO server initialized");

//     return io;
// };

// export const getIO = () => {
//     if (!io) {
//         throw new Error("Socket.io not initialized!");
//     }
//     return io;
// };

// // Get room statistics
// export const getRoomStats = (roomId) => {
//     if (rooms.has(roomId)) {
//         const participants = rooms.get(roomId);
//         return {
//             roomId,
//             participantCount: participants.size,
//             participants: Array.from(participants).map(id => ({
//                 socketId: id,
//                 username: usernames.get(id) || 'Anonymous'
//             }))
//         };
//     }
//     return null;
// };

// // Get all active rooms
// export const getAllRooms = () => {
//     const allRooms = [];
//     rooms.forEach((participants, roomId) => {
//         allRooms.push({
//             roomId,
//             participantCount: participants.size,
//             participants: Array.from(participants)
//         });
//     });
//     return allRooms;
// };
// // import { Server } from "socket.io"


// // let connections = {}
// // let messages = {}
// // let timeOnline = {}

// // export const connectToSocket = (server) => {
// //     const io = new Server(server, {
// //         cors: {
// //             origin: "*",
// //             methods: ["GET", "POST"],
// //             allowedHeaders: ["*"],
// //             credentials: true
// //         }
// //     });


// //     io.on("connection", (socket) => {

// //         console.log("SOMETHING CONNECTED")

// //         socket.on("join-call", (path) => {

// //             if (connections[path] === undefined) {
// //                 connections[path] = []
// //             }
// //             connections[path].push(socket.id)

// //             timeOnline[socket.id] = new Date();

// //             // connections[path].forEach(elem => {
// //             //     io.to(elem)
// //             // })

// //             for (let a = 0; a < connections[path].length; a++) {
// //                 io.to(connections[path][a]).emit("user-joined", socket.id, connections[path])
// //             }

// //             if (messages[path] !== undefined) {
// //                 for (let a = 0; a < messages[path].length; ++a) {
// //                     io.to(socket.id).emit("chat-message", messages[path][a]['data'],
// //                         messages[path][a]['sender'], messages[path][a]['socket-id-sender'])
// //                 }
// //             }

// //         })

// //         socket.on("signal", (toId, message) => {
// //             io.to(toId).emit("signal", socket.id, message);
// //         })

// //         socket.on("chat-message", (data, sender) => {

// //             const [matchingRoom, found] = Object.entries(connections)
// //                 .reduce(([room, isFound], [roomKey, roomValue]) => {


// //                     if (!isFound && roomValue.includes(socket.id)) {
// //                         return [roomKey, true];
// //                     }

// //                     return [room, isFound];

// //                 }, ['', false]);

// //             if (found === true) {
// //                 if (messages[matchingRoom] === undefined) {
// //                     messages[matchingRoom] = []
// //                 }

// //                 messages[matchingRoom].push({ 'sender': sender, "data": data, "socket-id-sender": socket.id })
// //                 console.log("message", matchingRoom, ":", sender, data)

// //                 connections[matchingRoom].forEach((elem) => {
// //                     io.to(elem).emit("chat-message", data, sender, socket.id)
// //                 })
// //             }

// //         })

// //         socket.on("disconnect", () => {

// //             var diffTime = Math.abs(timeOnline[socket.id] - new Date())

// //             var key

// //             for (const [k, v] of JSON.parse(JSON.stringify(Object.entries(connections)))) {

// //                 for (let a = 0; a < v.length; ++a) {
// //                     if (v[a] === socket.id) {
// //                         key = k

// //                         for (let a = 0; a < connections[key].length; ++a) {
// //                             io.to(connections[key][a]).emit('user-left', socket.id)
// //                         }

// //                         var index = connections[key].indexOf(socket.id)

// //                         connections[key].splice(index, 1)


// //                         if (connections[key].length === 0) {
// //                             delete connections[key]
// //                         }
// //                     }
// //                 }

// //             }


// //         })


// //     })


// //     return io;
// // }

