# Video Meeting Application

A full-stack web application that enables real-time video conferencing with chat functionality, screen sharing, and participant management. Built with React, Express, Socket.IO, and WebRTC technology.

## 🎯 Features

### Core Functionality
- **Video Conferencing**: Real-time peer-to-peer video communication using WebRTC
- **Audio Communication**: Built-in microphone support with toggle controls
- **Chat System**: Real-time messaging with private chat support
- **Screen Sharing**: Share your screen with meeting participants
- **Participant Management**: View active participants and their status
- **Meeting History**: Track and access previous meetings

### UI/UX Features
- **Responsive Design**: Works seamlessly on desktop and tablet devices
- **Video Grid**: Multiple video streams displayed in a responsive grid layout
- **Draggable Videos**: Move and arrange video windows as needed
- **Chat Panel**: Collapsible chat interface for messaging
- **Participant Panel**: View all meeting participants
- **Dark Mode Support**: Comfortable viewing experience
- **Material-UI Components**: Professional and intuitive interface

### Technical Features
- **Room-Based Meetings**: Create unique meeting rooms with custom URLs
- **Secure Chat History**: Messages stored locally with session persistence
- **Auto-Cleanup**: Automatic removal of empty rooms and old meeting data
- **CORS Support**: Cross-origin resource sharing for flexible deployment
- **Socket.IO Integration**: Real-time bidirectional communication

## 📋 Project Structure

```
Zoom/
├── frontend/                    # React frontend application
│   ├── src/
│   │   ├── pages/              # Page components
│   │   │   ├── VideoMeet.jsx    # Main video meeting component
│   │   │   ├── home.jsx         # Home page
│   │   │   ├── landing.jsx      # Landing page
│   │   │   ├── authentication.jsx # Auth page
│   │   │   ├── history.jsx      # Meeting history
│   │   │   ├── ChatPanel.jsx    # Chat interface
│   │   │   ├── VideoControls.jsx # Video controls
│   │   │   ├── VideoGrid.jsx    # Video grid layout
│   │   │   ├── ParticipantsPanel.jsx # Participants list
│   │   │   └── DraggableVideo.jsx # Draggable video component
│   │   ├── contexts/           # React contexts
│   │   │   └── AuthContext.jsx  # Authentication state management
│   │   ├── styles/             # CSS module styles
│   │   ├── utils/              # Utility functions
│   │   │   └── withAuth.jsx    # Auth wrapper HOC
│   │   ├── App.js              # Main app component
│   │   ├── index.js            # React entry point
│   │   └── environment.js       # Environment configuration
│   ├── public/                 # Static assets
│   ├── package.json            # Frontend dependencies
│   └── README.md
│
├── backend/                    # Express backend server
│   ├── src/
│   │   ├── controllers/        # Business logic
│   │   │   ├── socketManager.js # Socket.IO event handlers
│   │   │   └── user.controller.js # User management
│   │   ├── models/             # Database models
│   │   │   ├── user.model.js   # User schema
│   │   │   └── meeting.model.js # Meeting schema
│   │   ├── routes/             # API routes
│   │   │   └── users.routes.js # User endpoints
│   │   └── app.js              # Main Express app & Socket.IO setup
│   ├── package.json            # Backend dependencies
│   └── .env                    # Environment variables (create this file)
│
└── package.json               # Root package.json
```

## 🚀 Getting Started

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn package manager
- Modern web browser with WebRTC support

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd Zoom
   ```

2. **Install backend dependencies**
   ```bash
   cd backend
   npm install
   ```

3. **Install frontend dependencies**
   ```bash
   cd ../frontend
   npm install
   ```

4. **Configure environment variables**
   
   Create a `.env` file in the `backend` directory:
   ```env
   PORT=5000
   NODE_ENV=development
   ```

### Running the Application

#### Option 1: Run both servers separately

**Terminal 1 - Backend Server:**
```bash
cd backend
npm run dev
# Server runs on http://localhost:5000
```

**Terminal 2 - Frontend Server:**
```bash
cd frontend
npm start
# Frontend runs on http://localhost:3000
```

#### Option 2: Using npm scripts from root

From the root directory:
```bash
# Start only backend
npm run backend:dev

# Start only frontend
npm run frontend:start

# Build frontend for production
npm run frontend:build
```

## 📚 Available Scripts

### Backend Scripts
```bash
npm run dev        # Start with nodemon (development)
npm start          # Start production server
npm run prod       # Start with PM2 (production)
```

### Frontend Scripts
```bash
npm start          # Start development server
npm build          # Build for production
npm test           # Run tests
npm eject          # Eject from Create React App (irreversible)
```

## 🔌 Socket.IO Events

### Client → Server Events

**Connection Events:**
- `join-call(roomUrl, username)` - Join a video meeting room

**Messaging Events:**
- `chat-message(message, username)` - Send public chat message
- `private-message(message, senderName, targetSocketId, targetName)` - Send private message
- `clear-chat-for-all()` - Clear chat for all participants

**Meeting Management:**
- `signal(toId, message)` - WebRTC signaling
- `leave-meeting()` - Explicitly leave a meeting
- `disconnect` - User disconnects (automatic)

### Server → Client Events

**Room Events:**
- `all-participants` - List of all participants with names
- `participant-name(socketId, username)` - New participant joined
- `user-joined(socketId, clients)` - User joined notification
- `user-left(socketId)` - User left notification

**Chat Events:**
- `chat-history` - Previous chat messages in room
- `chat-message(message, username, socketId)` - Receive public message
- `private-message(message, senderName, targetName, senderId)` - Receive private message
- `chat-cleared` - Chat was cleared for all

**WebRTC Events:**
- `signal(fromId, message)` - WebRTC signaling data

## 🛠️ Technology Stack

### Frontend
- **React** 18.2.0 - UI library
- **Material-UI (MUI)** 5.15.4 - Component library
- **Socket.IO Client** 4.7.3 - Real-time communication
- **PeerJS** 1.5.5 - WebRTC abstraction
- **React Router** 6.21.1 - Client-side routing
- **React Draggable** 4.5.0 - Draggable component support
- **React Resizable Panels** 3.0.6 - Resizable panel layout
- **Axios** 1.6.5 - HTTP client

### Backend
- **Express** 4.21.2 - Web framework
- **Socket.IO** 4.8.1 - Real-time communication
- **PeerJS** 1.5.5 - WebRTC signaling
- **Mongoose** 8.19.1 - MongoDB ODM
- **Bcrypt** 5.1.1 - Password hashing
- **CORS** 2.8.5 - Cross-origin support
- **Nodemon** 3.1.10 - Development server reload
- **UUID** 13.0.0 - Unique identifier generation

## 💡 Key Features Explanation

### Real-Time Communication
The application uses Socket.IO for real-time, bidirectional communication between clients and the server. This enables:
- Instant chat messages
- Live participant updates
- WebRTC signaling relay

### WebRTC Peer-to-Peer Video
Video streams are transmitted directly between peers using WebRTC, with the server acting as a signaling server to facilitate initial connection establishment.

### Room Management
Each meeting is identified by a unique URL. The server maintains room state using Maps:
- `roomChats` - Chat history per room
- `roomParticipants` - Active participants
- `participantNames` - Name mapping for socket IDs

### Automatic Cleanup
When the last participant leaves a room, all associated data (chat history, participant list) is automatically deleted to save server resources.

### Local Storage
Chat messages are persisted in browser localStorage with automatic cleanup of meetings older than 24 hours.

## 🔐 Security Considerations

- CORS is currently set to accept all origins (`"*"`) - configure for production
- No authentication on Socket.IO events - implement token-based auth for production
- Implement rate limiting for chat messages
- Add input validation and sanitization
- Use HTTPS in production
- Store sensitive data securely

## 🚀 Deployment

### Backend Deployment

**Using PM2 (Recommended for Production):**
```bash
cd backend
npm install -g pm2
npm run prod
```

**Using Docker:**
```dockerfile
FROM node:18
WORKDIR /app
COPY . .
RUN npm install
EXPOSE 5000
CMD ["npm", "start"]
```

### Frontend Deployment

**Build for Production:**
```bash
cd frontend
npm run build
```

**Deploy to:**
- Vercel: `npm install -g vercel && vercel`
- Netlify: Drag and drop `build` folder
- Any static hosting: Serve the `build` folder contents

**Update API endpoint in `environment.js`:**
```javascript
const server = "your-backend-url";
export default server;
```

## 📱 Browser Compatibility

- Chrome/Edge: ✅ Full support
- Firefox: ✅ Full support
- Safari: ✅ Full support (iOS 14.5+)
- Opera: ✅ Full support
- IE 11: ❌ Not supported

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the ISC License - see the `package.json` file for details.

## 🆘 Troubleshooting

### Issue: Video not showing
- Check browser permissions for camera/microphone
- Ensure STUN server is accessible (google.com STUN is used)
- Check browser console for WebRTC errors
- Verify firewall isn't blocking WebRTC

### Issue: Chat not working
- Check Socket.IO connection in browser console
- Verify backend server is running
- Check for CORS errors
- Clear browser localStorage if chat history is corrupted

### Issue: Cannot connect to other participants
- Ensure both users are in the same room URL
- Check if backend server is running
- Verify firewall isn't blocking WebRTC
- Try reloading the page

### Issue: Microphone/Camera not working
- Check browser permissions settings
- Ensure device is not in use by another application
- Try a different browser
- Restart your computer

## 📞 Support

For issues and questions:
1. Check the troubleshooting section above
2. Review console errors in browser developer tools
3. Check server logs in terminal
4. Open an issue in the repository

## 🎓 Learning Resources

- [WebRTC Documentation](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API)
- [Socket.IO Guide](https://socket.io/docs/)
- [React Documentation](https://react.dev)
- [Express.js Guide](https://expressjs.com)
- [PeerJS Tutorial](https://peerjs.com)

---

**Happy Video Conferencing! 🎥**

Last Updated: November 2024
