import React, { useState, useRef, useEffect } from 'react';
import moment from 'moment';

const ChatPanel = ({ messages, activeTab, onTabChange, onSendMessage, currentUser, document }) => {
  const [newMessage, setNewMessage] = useState('');
  const [selectedLineFilter, setSelectedLineFilter] = useState('all');
  const messagesEndRef = useRef(null);
  const chatInputRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (newMessage.trim()) {
      onSendMessage(newMessage);
      setNewMessage('');
    }
  };

  const getInitials = (username) => {
    return username
      .split(' ')
      .map(name => name[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const formatTime = (timestamp) => {
    return moment(timestamp).format('HH:mm');
  };

  const formatDateTime = (timestamp) => {
    return moment(timestamp).format('MMM DD, HH:mm:ss');
  };

  // Get all history changes
  const getAllHistoryChanges = () => {
    if (!document || !document.history || !Array.isArray(document.history)) return [];
    return document.history.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  };

  // Merge adjacent history changes on the same line by the same person
  // Merges consecutive edits: j → ja → jai becomes j → jai
  const mergeAdjacentChanges = (changes) => {
    if (changes.length === 0) return [];
    
    const merged = [];
    let currentChange = { ...changes[0] };
    
    for (let i = 1; i < changes.length; i++) {
      const nextChange = changes[i];
      
      // Check if we can merge:
      // 1. Same user
      // 2. Same line(s) or overlapping lines
      // 3. Adjacent in time (within 5 seconds)
      // 4. The new content of current matches the old content of next (sequential edits)
      const timeDiff = Math.abs(new Date(currentChange.timestamp) - new Date(nextChange.timestamp));
      const sameUser = currentChange.userId === nextChange.userId || currentChange.username === nextChange.username;
      const sameLines = currentChange.lines && nextChange.lines && 
        Array.isArray(currentChange.lines) && Array.isArray(nextChange.lines) &&
        currentChange.lines.some(line => nextChange.lines.includes(line));
      const isAdjacent = timeDiff < 5000; // 5 seconds
      
      // Check if nextChange's oldContent matches currentChange's newContent (sequential edit)
      const isSequentialEdit = currentChange.newContent === nextChange.oldContent;
      
      if (sameUser && sameLines && isAdjacent && isSequentialEdit) {
        // Merge: keep original oldContent, use latest newContent, combine lines, use newer timestamp
        currentChange = {
          ...currentChange,
          oldContent: currentChange.oldContent, // Keep the original old content
          newContent: nextChange.newContent, // Use the latest new content
          lines: Array.from(new Set([...currentChange.lines, ...nextChange.lines])).sort((a, b) => a - b),
          timestamp: nextChange.timestamp // Use newer timestamp
        };
      } else {
        // Can't merge, add current and move to next
        merged.push(currentChange);
        currentChange = { ...nextChange };
      }
    }
    
    // Add the last change
    merged.push(currentChange);
    
    return merged;
  };

  // Filter history changes based on selected line
  const getFilteredHistoryChanges = () => {
    const allChanges = getAllHistoryChanges();
    
    // First filter: only show changes that have actual changed lines (not just positional shifts)
    const actualChanges = allChanges.filter(change => 
      change.lines && Array.isArray(change.lines) && change.lines.length > 0
    );
    
    // Merge adjacent changes on same line by same person
    const mergedChanges = mergeAdjacentChanges(actualChanges);
    
    // Second filter: apply line filter if selected
    if (selectedLineFilter === 'all') {
      return mergedChanges;
    }
    return mergedChanges.filter(change => 
      change.lines && change.lines.includes(parseInt(selectedLineFilter))
    );
  };

  // Get unique line numbers for filter dropdown
  const getLineNumbers = () => {
    if (!document || !document.history || !Array.isArray(document.history)) return [];
    const allLines = new Set();
    document.history.forEach(change => {
      if (change.lines && Array.isArray(change.lines)) {
        change.lines.forEach(line => allLines.add(line));
      }
    });
    return Array.from(allLines).sort((a, b) => a - b).map(line => line.toString());
  };

  // Extract context around changed lines (1 line before, changed lines, 1 line after)
  const getContextAroundChanges = (content, changedLines) => {
    if (!content || !changedLines || changedLines.length === 0) {
      return { lines: [], startLine: 1, endLine: 1 };
    }

    const lines = content.split('\n');
    const changedLineNumbers = changedLines.map(line => parseInt(line)).sort((a, b) => a - b);
    
    // Find the range: start from first changed line - 1, end at last changed line + 1
    const firstChangedLine = changedLineNumbers[0];
    const lastChangedLine = changedLineNumbers[changedLineNumbers.length - 1];
    
    const startLine = Math.max(1, firstChangedLine - 1); // 1 line before, but not before line 1
    const endLine = Math.min(lines.length, lastChangedLine + 1); // 1 line after, but not beyond file
    
    // Extract the context lines
    const contextLines = lines.slice(startLine - 1, endLine); // -1 because array is 0-indexed
    
    return {
      lines: contextLines,
      startLine: startLine,
      endLine: endLine,
      changedLineNumbers: changedLineNumbers
    };
  };

  return (
    <div className="right-panel">
      <div className="chat-tabs">
        <button
          className={`chat-tab ${activeTab === 'chat' ? 'active' : ''}`}
          onClick={() => onTabChange('chat')}
        >
          Chat
        </button>
        <button
          className={`chat-tab ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => onTabChange('history')}
        >
          History
        </button>
      </div>
      
      <div className="chat-container">
        {activeTab === 'chat' && (
          <>
            <div className="chat-messages">
              {messages.map((message) => (
                <div key={message.id} className="chat-message">
                  <div 
                    className="message-avatar"
                    style={{ backgroundColor: message.color }}
                  >
                    {getInitials(message.username)}
                  </div>
                  <div className="message-content">
                    <div className="message-header">
                      <span className="message-username">{message.username}</span>
                      <span className="message-time">{formatTime(message.timestamp)}</span>
                    </div>
                    <div className="message-text">{message.message}</div>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>
            
            <div className="chat-input-container">
              <form onSubmit={handleSendMessage} className="chat-input-wrapper">
                <input
                  ref={chatInputRef}
                  type="text"
                  className="chat-input"
                  placeholder="Type a message..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                />
                <button type="submit" className="send-button">
                  ✈️
                </button>
              </form>
            </div>
          </>
        )}
        
        {activeTab === 'history' && (
          <div style={{ padding: '16px', height: '100%', display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: '14px', marginBottom: '12px', color: '#fff', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span>Change History</span>
              <select
                value={selectedLineFilter}
                onChange={(e) => setSelectedLineFilter(e.target.value)}
                style={{
                  padding: '4px 8px',
                  backgroundColor: '#2d2d2d',
                  color: '#fff',
                  border: '1px solid #404040',
                  borderRadius: '4px',
                  fontSize: '12px'
                }}
              >
                <option value="all">All Lines</option>
                {getLineNumbers().map(lineNum => (
                  <option key={lineNum} value={lineNum}>Line {lineNum}</option>
                ))}
              </select>
            </div>
            
            <div style={{ flex: 1, overflowY: 'auto', maxHeight: 'calc(100vh - 200px)' }}>
              {getFilteredHistoryChanges().length > 0 ? (
                getFilteredHistoryChanges().map((change) => (
                  <div key={change.id} style={{
                    marginBottom: '12px',
                    padding: '12px',
                    backgroundColor: '#1a1a1a',
                    borderRadius: '6px',
                    border: '1px solid #333'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                      <div 
                        style={{ 
                          width: '12px', 
                          height: '12px', 
                          borderRadius: '50%', 
                          backgroundColor: change.userColor || '#666' 
                        }}
                      />
                      <span style={{ fontWeight: '500', color: '#fff' }}>{change.username}</span>
                      <span style={{ color: '#888', fontSize: '11px' }}>
                        Lines: {change.lines && change.lines.length > 0 
                          ? change.lines.join(', ') 
                          : 'N/A'}
                      </span>
                      <span style={{ color: '#666', fontSize: '11px', marginLeft: 'auto' }}>
                        {formatDateTime(change.timestamp)}
                      </span>
                    </div>
                    
                    {(() => {
                      const oldContext = change.oldContent && change.lines && change.lines.length > 0
                        ? getContextAroundChanges(change.oldContent, change.lines)
                        : null;
                      const newContext = change.newContent && change.lines && change.lines.length > 0
                        ? getContextAroundChanges(change.newContent, change.lines)
                        : null;
                      
                      return (
                        <>
                          {oldContext && oldContext.lines.length > 0 && (
                            <div style={{ marginBottom: '8px' }}>
                              <div style={{ fontSize: '11px', color: '#888', marginBottom: '4px' }}>
                                Previous (Lines {oldContext.startLine}-{oldContext.endLine}):
                              </div>
                              <div style={{ 
                                fontSize: '11px', 
                                color: '#ccc',
                                backgroundColor: '#2d2d2d',
                                padding: '6px',
                                borderRadius: '3px',
                                fontFamily: 'monospace',
                                whiteSpace: 'pre',
                                maxHeight: '120px',
                                overflowY: 'auto',
                                border: '1px solid #404040',
                                lineHeight: '1.5'
                              }}>
                                {oldContext.lines.map((line, index) => {
                                  const lineNum = oldContext.startLine + index;
                                  const isChanged = oldContext.changedLineNumbers.includes(lineNum);
                                  return (
                                    <div 
                                      key={index}
                                      style={{
                                        backgroundColor: isChanged ? '#4a1a1a' : 'transparent',
                                        padding: '2px 4px',
                                        color: isChanged ? '#ff6b6b' : '#ccc'
                                      }}
                                    >
                                      <span style={{ color: '#666', marginRight: '8px', display: 'inline-block', width: '40px', textAlign: 'right' }}>
                                        {lineNum}:
                                      </span>
                                      {line || ' '}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                          
                          {newContext && newContext.lines.length > 0 && (
                            <div>
                              <div style={{ fontSize: '11px', color: '#888', marginBottom: '4px' }}>
                                New (Lines {newContext.startLine}-{newContext.endLine}):
                              </div>
                              <div style={{ 
                                fontSize: '11px', 
                                color: '#fff',
                                backgroundColor: '#2d2d2d',
                                padding: '6px',
                                borderRadius: '3px',
                                fontFamily: 'monospace',
                                whiteSpace: 'pre',
                                maxHeight: '120px',
                                overflowY: 'auto',
                                border: '1px solid #404040',
                                lineHeight: '1.5'
                              }}>
                                {newContext.lines.map((line, index) => {
                                  const lineNum = newContext.startLine + index;
                                  const isChanged = newContext.changedLineNumbers.includes(lineNum);
                                  return (
                                    <div 
                                      key={index}
                                      style={{
                                        backgroundColor: isChanged ? '#1a4a1a' : 'transparent',
                                        padding: '2px 4px',
                                        color: isChanged ? '#4caf50' : '#fff'
                                      }}
                                    >
                                      <span style={{ color: '#666', marginRight: '8px', display: 'inline-block', width: '40px', textAlign: 'right' }}>
                                        {lineNum}:
                                      </span>
                                      {line || ' '}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                          
                          {(!oldContext || oldContext.lines.length === 0) && (!newContext || newContext.lines.length === 0) && (
                            <div style={{ fontSize: '11px', color: '#888', fontStyle: 'italic' }}>
                              No context available
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </div>
                ))
              ) : (
                <div style={{ 
                  textAlign: 'center', 
                  color: '#666', 
                  fontSize: '12px',
                  padding: '20px'
                }}>
                  No changes found for the selected filter.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatPanel;
