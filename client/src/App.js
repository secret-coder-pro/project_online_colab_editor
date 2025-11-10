import React, { useState, useEffect } from "react";
import io from "socket.io-client";
import LeftPanel from "./components/LeftPanel";
import CodeEditor from "./components/CodeEditor";
import ChatPanel from "./components/ChatPanel";
import LandingPage from "./components/LandingPage";
import "./styles/index.css";

const App = () => {
  const [socket, setSocket] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [document, setDocument] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [activeLeftTab, setActiveLeftTab] = useState("connected");
  const [activeChatTab, setActiveChatTab] = useState("chat");
  const [isRemoteUpdate, setIsRemoteUpdate] = useState(false);
  const [joined, setJoined] = useState(false);

  const getRandomColor = () => {
    const colors = [
      "#ff6b6b",
      "#4ecdc4",
      "#45b7d1",
      "#96ceb4",
      "#feca57",
      "#ff9ff3",
      "#54a0ff",
    ];
    return colors[Math.floor(Math.random() * colors.length)];
  };

  // Connect socket only after user joins
  const handleJoin = (username, ownerCode, roomId) => {
    // Use environment variable for server URL, fallback to same origin for deployment or localhost for dev
    const serverUrl = process.env.REACT_APP_SERVER_URL || 
      (window.location.hostname === 'localhost' 
        ? 'http://localhost:3001' 
        : window.location.origin);
    const newSocket = io(serverUrl);
    setSocket(newSocket);
    setJoined(true);

    newSocket.on("connect", () => {
      console.log("✅ Connected:", newSocket.id);
      console.log("✅ Socket connected:", newSocket.connected);
      const sessionId = roomId || 'default';
      console.log("📤 Joining session:", sessionId, "with username:", username, "ownerCode:", ownerCode || 'none');
      newSocket.emit("join-session", { username, sessionId, ownerCode });

      // Will be updated when session-data is received with role
      setCurrentUser({
        id: newSocket.id,
        username,
        status: "online",
        color: getRandomColor(),
        room: sessionId,
        role: 'guest', // Default, will be updated by server
      });
      console.log("👤 Current user set:", { id: newSocket.id, username, room: sessionId });
      
      // Test socket connection
      newSocket.emit("test-ping", { test: "ping" }, (response) => {
        console.log("🧪 Test ping response:", response);
      });
    });

    newSocket.on("session-data", (data) => {
      setDocument({
        ...data
      });
      setChatMessages(data.chat || []);
      // Update current user with role from server
      setCurrentUser(prev => ({
        ...prev,
        role: data.userRole || 'guest'
      }));
      console.log("👤 User role set to:", data.userRole || 'guest');
    });

    newSocket.on("users-list", (list) => setUsers(list));
    newSocket.on("user-joined", (u) => setUsers((p) => [...p, u]));
    newSocket.on("user-left", (d) =>
      setUsers((p) => p.filter((u) => u.id !== d.userId))
    );

    newSocket.on("document-updated", (data) => {
      console.log("📥 Received document-updated event!");
      console.log("📥 Received document-updated:", data);
      console.log("📥 Content length:", data.content?.length, "Language:", data.language);
      console.log("📥 Current socket ID:", newSocket.id);
      
      if (!data || !data.content) {
        console.error("❌ Invalid document-updated data:", data);
        return;
      }
      
      setIsRemoteUpdate(true);
      setDocument((prev) =>
        prev
          ? {
              ...prev,
              content: data.content,
              language: data.language || prev.language,
              lastModified: data.lastModified,
              history: data.history || prev.history || [], // Update history from server
            }
          : {
              id: prev?.id || 'default',
              name: prev?.name || 'untitled.py',
              content: data.content,
              language: data.language || 'python',
              output: prev?.output || '',
              history: data.history || prev?.history || [],
              chat: prev?.chat || [],
              lastModified: data.lastModified,
            }
      );
      // Reset flag after component has had time to update
      setTimeout(() => setIsRemoteUpdate(false), 1500);
    });
    
    // Add error handler
    newSocket.on("connect_error", (error) => {
      console.error("❌ Connection error:", error);
    });
    
    newSocket.on("disconnect", (reason) => {
      console.warn("⚠️ Disconnected:", reason);
    });

    newSocket.on("code-executed", (data) =>
      setDocument((prev) => (prev ? { ...prev, output: data.output } : prev))
    );

    newSocket.on("history-updated", (data) =>
      setDocument((prev) =>
        prev
          ? { ...prev, history: [...(prev.history || []), data.change] }
          : prev
      )
    );

    newSocket.on("new-message", (msg) =>
      setChatMessages((prev) => [...prev, msg])
    );

    newSocket.on("error", (data) => {
      console.error("❌ Error from server:", data.message);
      alert(data.message || "An error occurred");
    });

    return () => newSocket.close();
  };

  const handleContentChange = (content, changedLines, language, operationType = 'edit') => {
    if (socket && socket.connected && currentUser) {
      const sessionId = currentUser.room || 'default';
      console.log('📤 Emitting content-change:', { sessionId, contentLength: content?.length, changedLines, language, operationType, socketId: socket.id });
      socket.emit("content-change", { sessionId, content, changedLines, language, operationType });
    } else {
      console.warn('⚠️ Cannot send content-change:', { socket: !!socket, connected: socket?.connected, currentUser: !!currentUser });
    }
  };

  const handleExecuteCode = (code, language) => {
    if (socket && socket.connected && currentUser) {
      const sessionId = currentUser.room || 'default';
      socket.emit("execute-code", { sessionId, code, language });
    }
  };

  const handleSendMessage = (msg) => {
    if (socket && msg.trim() && currentUser) {
      const sessionId = currentUser.room || 'default';
      socket.emit("chat-message", { sessionId, message: msg });
    }
  };

  const handleStatusChange = (status) => {
    if (socket) socket.emit("status-change", { status });
  };

  if (!joined) {
    return <LandingPage onJoin={handleJoin} />;
  }

  if (!socket || !currentUser) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "100vh",
          backgroundColor: "#1a1a1a",
          color: "#fff",
        }}
      >
        Connecting...
      </div>
    );
  }

  return (
    <div className="app">
      <LeftPanel
        users={users}
        activeTab={activeLeftTab}
        onTabChange={setActiveLeftTab}
        currentUser={currentUser}
        onStatusChange={handleStatusChange}
      />
      <CodeEditor
        document={document}
        onChange={handleContentChange}
        currentUser={currentUser}
        isRemoteUpdate={isRemoteUpdate}
        onExecute={handleExecuteCode}
      />
      <ChatPanel
        messages={chatMessages}
        activeTab={activeChatTab}
        onTabChange={setActiveChatTab}
        onSendMessage={handleSendMessage}
        currentUser={currentUser}
        document={document}
      />
    </div>
  );
};

export default App;
