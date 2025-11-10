import React, { useState } from "react";
import "../styles/LandingPage.css";

const LandingPage = ({ onJoin }) => {
  const [username, setUsername] = useState("");
  const [ownerCode, setOwnerCode] = useState("");
  const [roomId, setRoomId] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (username.trim() && roomId.trim()) {
      onJoin(username.trim(), ownerCode.trim() || null, roomId.trim());
    }
  };

  return (
    <div className="landing-container">
      <div className="landing-left">
        <div className="landing-card">
          <div className="landing-logo">⚡</div>
          <h1>Real-Time Code Editor</h1>
          <p>Collaborate live, chat, and code together.</p>

          <form onSubmit={handleSubmit}>
            <input
              type="text"
              placeholder="Enter username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
            <input
              type="text"
              placeholder="Enter room ID"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              required
            />
            <input
              type="password"
              placeholder="Owner code (optional)"
              value={ownerCode}
              onChange={(e) => setOwnerCode(e.target.value)}
            />
            <button type="submit">Join Editor</button>
          </form>
        </div>
      </div>

      <div className="landing-right">
        <img className="landing-bg" src="/images/waves.png" alt="background" />
      </div>
    </div>
  );
};

export default LandingPage;