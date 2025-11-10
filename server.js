const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const moment = require('moment');
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');

const execAsync = promisify(exec);

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(cors());
app.use(express.json());

// Store active sessions
const sessions = new Map();
const users = new Map();

// Default document structure
const defaultDocument = {
  id: uuidv4(),
  name: 'main.py',
  content: `def fibonacci(n):
    if n <= 1:
        return n
    return fibonacci(n - 1) + fibonacci(n - 2)

print(fibonacci(10))

# Optimized version with memoization
fib_memo = {}
def fibonacci_memo(n):
    if n in fib_memo:
        return fib_memo[n]
    if n <= 1:
        return n
    fib_memo[n] = fibonacci_memo(n - 1) + fibonacci_memo(n - 2)
    return fib_memo[n]

print(fibonacci_memo(10))`,
  language: 'python',
  output: '',
  history: [],
  chat: [],
  createdAt: new Date(),
  lastModified: new Date()
};

// Initialize default session
sessions.set('default', defaultDocument);

io.on('connection', (socket) => {
  console.log('✅ New socket connection:', socket.id);
  
  // Test connection handler
  socket.on('test-ping', (data, callback) => {
    console.log('🧪 Received test-ping from:', socket.id, 'Data:', data);
    if (callback) {
      callback({ status: 'ok', message: 'Server received your ping', socketId: socket.id });
    }
  });

  // Handle user join
  socket.on('join-session', (data) => {
    const { username, sessionId = 'default', ownerCode } = data;
    console.log('📥 Join-session request:', { username, sessionId, socketId: socket.id, ownerCode: ownerCode ? 'provided' : 'none' });
    
    // Check if session exists
    const isNewSession = !sessions.has(sessionId);
    
    // Determine user role
    let userRole = 'guest';
    const session = sessions.get(sessionId);
    
    if (isNewSession) {
      // First person creating the room
      if (ownerCode && ownerCode.trim()) {
        // Set owner_code for the room
        console.log('🔑 Setting owner_code for new session:', sessionId);
        if (!sessions.has(sessionId)) {
          sessions.set(sessionId, {
            ...defaultDocument,
            id: sessionId,
            ownerCode: ownerCode.trim()
          });
        }
        // First person gets owner role
        userRole = 'owner';
        console.log('👑 First person assigned owner role');
      } else {
        // No owner_code provided, room has no owner
        console.log('📝 Creating session without owner_code');
        sessions.set(sessionId, {
          ...defaultDocument,
          id: sessionId,
          ownerCode: null
        });
        userRole = 'guest';
      }
    } else {
      // Existing session - check owner_code
      const sessionOwnerCode = session.ownerCode;
      if (sessionOwnerCode && ownerCode && ownerCode.trim() === sessionOwnerCode) {
        // Correct owner_code provided
        userRole = 'owner';
        console.log('👑 User authenticated as owner');
      } else {
        // No owner_code or wrong owner_code
        userRole = 'guest';
        console.log('👤 User assigned guest role');
      }
    }
    
    const user = {
      id: socket.id,
      username,
      status: 'online',
      color: getRandomColor(),
      joinedAt: new Date(),
      role: userRole
    };
    
    users.set(socket.id, user);
    socket.join(sessionId);
    
    console.log('✅ User joined session:', username, 'Socket:', socket.id, 'Session:', sessionId, 'Role:', userRole);
    
    // Verify room membership
    const room = io.sockets.adapter.rooms.get(sessionId);
    const roomSize = room ? room.size : 0;
    console.log('📊 Room size after join:', roomSize, 'clients in session:', sessionId);
    
    // Log all clients in the room
    if (room) {
      const clientsInRoom = Array.from(room);
      console.log('👥 All clients in room:', clientsInRoom.map(id => {
        const u = users.get(id);
        return u ? `${u.username} (${id})` : id;
      }));
    }
    
    // Get session (create if needed)
    const currentSession = sessions.get(sessionId) || defaultDocument;
    
    // Send current session data with user role
    const sessionData = {
      ...currentSession,
      userRole: userRole
    };
    console.log('📤 Sending session-data to', username, 'Content length:', currentSession.content?.length, 'Role:', userRole);
    socket.emit('session-data', sessionData);
    
    // Notify others about new user
    socket.to(sessionId).emit('user-joined', user);
    
    // Send current users list
    const sessionUsers = Array.from(users.values()).filter(u => 
      Array.from(io.sockets.adapter.rooms.get(sessionId) || []).includes(u.id)
    );
    console.log('👥 Sending users-list:', sessionUsers.map(u => u.username));
    io.to(sessionId).emit('users-list', sessionUsers);
  });

  // Handle content change
  socket.on('content-change', (data) => {
    console.log('🔔 content-change event received!');
    console.log('🔔 Data:', JSON.stringify(data).substring(0, 200));
    
    const { sessionId = 'default', content, changedLines, language, operationType = 'edit' } = data;
    const user = users.get(socket.id);
    
    console.log('📥 Received content-change from', user?.username || 'unknown', 'Socket:', socket.id, 'SessionId:', sessionId);
    console.log('📥 Content length:', content?.length, 'Changed lines:', changedLines, 'Language:', language, 'Operation:', operationType);
    
    if (!user) {
      console.error('❌ User not found for content-change. Socket ID:', socket.id, 'Available users:', Array.from(users.keys()));
      return;
    }
    
    let session = sessions.get(sessionId);
    if (!session) {
      console.warn('⚠️ Session not found, creating new session:', sessionId);
      // Create a new session if it doesn't exist
      session = {
        id: sessionId,
        name: 'main.py',
        content: '',
        language: 'python',
        output: '',
        history: [],
        chat: [],
        createdAt: new Date(),
        lastModified: new Date(),
        ownerCode: null
      };
      sessions.set(sessionId, session);
    }
    
    // Get old content for history
    const oldContent = session.content || '';
    
    // Record change in history
    const change = {
      id: uuidv4(),
      userId: user.id,
      username: user.username,
      timestamp: new Date(),
      oldContent: oldContent,
      newContent: content,
      lines: changedLines || [],
      userColor: user.color,
      operationType: operationType // 'edit', 'undo', or 'redo'
    };
    
    session.history.push(change);
    session.content = content;
    if (language) session.language = language;
    session.lastModified = new Date();
    
    const room = io.sockets.adapter.rooms.get(sessionId);
    const roomSize = room ? room.size : 0;
    console.log('📤 Broadcasting document-updated to session:', sessionId, 'Room size:', roomSize, 'clients');
    
    // Log which clients are in the room
    if (room) {
      const clientsInRoom = Array.from(room);
      console.log('👥 Clients in room:', clientsInRoom.map(id => {
        const u = users.get(id);
        return u ? `${u.username} (${id})` : id;
      }));
      console.log('👤 Current user:', user.username, '(', socket.id, ')');
    }
    
    // Broadcast change to all users in session (except the one making the change)
    const broadcastData = {
      content,
      language: session.language,
      lastModified: session.lastModified,
      history: session.history // Include history so clients stay in sync
    };
    
    console.log('📤 Broadcasting document-updated to room:', sessionId);
    console.log('📤 Broadcast data:', { contentLength: content?.length, language: session.language });
    
    // Also verify the room exists and has clients BEFORE broadcasting
    const broadcastRoom = io.sockets.adapter.rooms.get(sessionId);
    if (broadcastRoom) {
      const clientsToNotify = Array.from(broadcastRoom).filter(id => id !== socket.id);
      console.log('👥 Clients that should receive update:', clientsToNotify.length, clientsToNotify);
      
      if (clientsToNotify.length > 0) {
        // Use io.to() instead of socket.to() to ensure broadcast to all clients in room
        socket.to(sessionId).emit('document-updated', broadcastData);
        console.log('✅ document-updated event emitted to room:', sessionId, 'excluding sender:', socket.id);
        console.log('✅ Broadcast sent to', clientsToNotify.length, 'client(s)');
      } else {
        console.warn('⚠️ No other clients in room to notify');
      }
    } else {
      console.warn('⚠️ Room not found for broadcast:', sessionId);
      // Try broadcasting anyway
      socket.to(sessionId).emit('document-updated', broadcastData);
    }
    
    // Broadcast history update to all users in session (including the sender)
    io.to(sessionId).emit('history-updated', {
      change
    });
    
    console.log('✅ Content change processed and broadcasted');
  });

  // Handle code execution
  socket.on('execute-code', async (data) => {
    const { sessionId = 'default', code, language } = data;
    const user = users.get(socket.id);
    
    console.log('🔨 Execute code request:', { language, codeLength: code?.length, username: user?.username });
    
    if (!user) {
      console.error('❌ User not found for execute-code');
      socket.emit('code-executed', { output: 'Error: User not authenticated' });
      return;
    }
    
    if (!code || !code.trim()) {
      socket.emit('code-executed', { output: 'Error: No code provided' });
      return;
    }
    
    let output = '';
    let error = null;
    
    try {
      const tempDir = path.join(__dirname, 'temp');
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }
      
      if (language === 'python') {
        // Write code to temporary file
        const pythonFile = path.join(tempDir, `temp_${uuidv4()}.py`);
        fs.writeFileSync(pythonFile, code);
        
        // Execute Python code (try python3 first, then python)
        try {
          const { stdout, stderr } = await execAsync(`python3 "${pythonFile}"`, {
            timeout: 10000, // 10 second timeout
            maxBuffer: 1024 * 1024 // 1MB buffer
          });
          output = stdout || stderr || '';
        } catch (python3Error) {
          // Try python if python3 fails
          try {
            const { stdout, stderr } = await execAsync(`python "${pythonFile}"`, {
              timeout: 10000,
              maxBuffer: 1024 * 1024
            });
            output = stdout || stderr || '';
          } catch (pythonError) {
            output = pythonError.stderr || pythonError.stdout || `Error: ${pythonError.message}`;
            error = pythonError;
          }
        }
        
        // Clean up
        try {
          if (fs.existsSync(pythonFile)) {
            fs.unlinkSync(pythonFile);
          }
        } catch (e) {
          console.error('Cleanup error:', e);
        }
        
      } else if (language === 'java') {
        // Extract class name from code (simplified - assumes public class)
        const classMatch = code.match(/public\s+class\s+(\w+)/);
        const className = classMatch ? classMatch[1] : 'Main';
        
        // Write code to temporary file with proper class name
        const javaFile = path.join(tempDir, `${className}.java`);
        fs.writeFileSync(javaFile, code);
        
        // Compile Java code
        try {
          await execAsync(`javac "${javaFile}"`, {
            timeout: 5000,
            maxBuffer: 1024 * 1024
          });
          
          // Run Java code
          const { stdout, stderr } = await execAsync(`java -cp "${tempDir}" ${className}`, {
            timeout: 10000,
            maxBuffer: 1024 * 1024
          });
          
          output = stdout || stderr || '';
        } catch (compileError) {
          output = compileError.stderr || compileError.stdout || `Error: ${compileError.message}`;
          error = compileError;
        }
        
        // Clean up
        try {
          if (fs.existsSync(javaFile)) {
            fs.unlinkSync(javaFile);
          }
          const classFile = path.join(tempDir, `${className}.class`);
          if (fs.existsSync(classFile)) {
            fs.unlinkSync(classFile);
          }
        } catch (e) {
          console.error('Cleanup error:', e);
        }
        
      } else {
        output = `Error: Language ${language} is not supported for execution`;
      }
      
    } catch (err) {
      output = `Error: ${err.message}`;
      error = err;
      console.error('Code execution error:', err);
    }
    
    // Update session output
    const session = sessions.get(sessionId);
    if (session) {
      session.output = output;
    }
    
    // Broadcast execution result to all users in session
    io.to(sessionId).emit('code-executed', {
      output,
      language,
      user: {
        id: user.id,
        username: user.username,
        color: user.color
      }
    });
    
    console.log('✅ Code execution completed:', { language, outputLength: output?.length });
  });

  // Handle chat messages
  socket.on('chat-message', (data) => {
    const { sessionId = 'default', message } = data;
    const user = users.get(socket.id);
    
    if (!user || !message.trim()) return;
    
    const chatMessage = {
      id: uuidv4(),
      userId: user.id,
      username: user.username,
      message: message.trim(),
      timestamp: new Date(),
      color: user.color
    };
    
    const session = sessions.get(sessionId);
    if (session) {
      session.chat.push(chatMessage);
      
      // Broadcast message to all users in session
      io.to(sessionId).emit('new-message', chatMessage);
    }
  });

  // Handle user status change
  socket.on('status-change', (data) => {
    const { status } = data;
    const user = users.get(socket.id);
    
    if (user) {
      user.status = status;
      socket.broadcast.emit('user-status-changed', {
        userId: user.id,
        status
      });
    }
  });

  // Handle disconnect
  socket.on('disconnect', () => {
    const user = users.get(socket.id);
    if (user) {
      // Find which session the user was in
      const rooms = Array.from(socket.rooms);
      rooms.forEach(roomId => {
        // Skip the socket's own room (socket.id)
        if (roomId !== socket.id) {
          console.log('👋 User disconnecting from session:', roomId, 'User:', user.username);
          
          // Notify others in the session that this user left
          socket.to(roomId).emit('user-left', {
            userId: user.id,
            username: user.username
          });
          
          // Update users list for the session
          const sessionUsers = Array.from(users.values())
            .filter(u => u.id !== user.id && Array.from(io.sockets.adapter.rooms.get(roomId) || []).includes(u.id));
          io.to(roomId).emit('users-list', sessionUsers);
        }
      });
      
      // Remove user from users map
      users.delete(socket.id);
      console.log('✅ User disconnected and removed:', user.username, 'Socket:', socket.id);
    } else {
      console.log('User disconnected (no user found):', socket.id);
    }
  });
});

// Reset endpoint - clears all sessions and users data
app.post('/api/reset', (req, res) => {
  console.log('🔄 Resetting all server data...');
  
  // Clear all sessions (including history, chat, room IDs, etc.)
  sessions.clear();
  
  // Clear all users
  users.clear();
  
  // Reinitialize default session
  sessions.set('default', {
    ...defaultDocument,
    id: 'default'
  });
  
  // Disconnect all socket connections (optional - you can remove this if you want to keep connections)
  io.emit('server-reset', { message: 'Server data has been reset' });
  
  console.log('✅ All server data cleared. Default session reinitialized.');
  res.json({ 
    success: true, 
    message: 'All server data cleared (sessions, users, history, chat, room IDs)' 
  });
});

// Serve static files from React app build (for production)
// MUST be after all API routes to avoid intercepting them
if (process.env.NODE_ENV === 'production') {
  const path = require('path');
  
  // Serve static files from React build
  app.use(express.static(path.join(__dirname, 'client/build')));
  
  // Serve React app for all routes not starting with /api or /socket.io
  app.get('*', (req, res) => {
    // Don't serve React app for API routes or socket.io
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      return res.status(404).json({ error: 'Not found' });
    }
    res.sendFile(path.join(__dirname, 'client/build/index.html'));
  });
}

// Helper function to get random color for user
function getRandomColor() {
  const colors = ['#ff6b6b', '#4ecdc4', '#45b7d1', '#96ceb4', '#feca57', '#ff9ff3', '#54a0ff'];
  return colors[Math.floor(Math.random() * colors.length)];
}

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
