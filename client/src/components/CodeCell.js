import React, { useState, useRef, useEffect } from 'react';

const CodeCell = ({ cell, cellNumber, onChange, onExecute, currentUser, isRemoteUpdate, onAddCell, onDeleteCell }) => {
  const [content, setContent] = useState(cell.content || '');
  const [isExecuting, setIsExecuting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const textareaRef = useRef(null);

  useEffect(() => {
    // Force refresh when receiving updates from other users
    if (isRemoteUpdate) {
      setIsRefreshing(true);
      setContent(cell.content || '');
      
      // Add a visual indicator and then remove it
      setTimeout(() => {
        setIsRefreshing(false);
      }, 500);
    } else {
      setContent(cell.content || '');
    }
  }, [cell.content, isRemoteUpdate]);

  const handleContentChange = (e) => {
    const newContent = e.target.value;
    setContent(newContent);
    onChange(newContent);
  };

  const handleExecute = async () => {
    if (!content.trim()) return;
    
    setIsExecuting(true);
    onExecute(content);
    
    // Simulate execution time
    setTimeout(() => {
      setIsExecuting(false);
    }, 1000);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleExecute();
    }
  };

  return (
    <div className="cell" style={{ 
      position: 'relative',
      opacity: isRefreshing ? 0.7 : 1,
      transition: 'opacity 0.3s ease'
    }}>
      {isRefreshing && (
        <div style={{
          position: 'absolute',
          top: '8px',
          right: '8px',
          backgroundColor: '#4caf50',
          color: 'white',
          padding: '2px 6px',
          borderRadius: '3px',
          fontSize: '10px',
          zIndex: 10
        }}>
          🔄 Updating...
        </div>
      )}
      
      <div className="cell-header">
        <span className="cell-type">CODE</span>
        <span>{cellNumber}</span>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              console.log('Add button clicked for cell:', cell.id);
              if (onAddCell) {
                onAddCell(cell.id);
              } else {
                console.error('onAddCell handler not provided');
              }
            }}
            title="Add new cell below"
            style={{
              padding: '4px 8px',
              backgroundColor: '#007acc',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '12px'
            }}
          >
            ➕ Add
          </button>
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              console.log('Delete button clicked for cell:', cell.id);
              if (onDeleteCell) {
                onDeleteCell(cell.id);
              } else {
                console.error('onDeleteCell handler not provided');
              }
            }}
            title="Delete this cell"
            style={{
              padding: '4px 8px',
              backgroundColor: '#d32f2f',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '12px'
            }}
          >
            🗑️ Delete
          </button>
          <button
            onClick={handleExecute}
            disabled={isExecuting || !content.trim()}
            style={{
              padding: '4px 8px',
              backgroundColor: isExecuting ? '#666' : '#4caf50',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: isExecuting ? 'not-allowed' : 'pointer',
              fontSize: '12px'
            }}
          >
            {isExecuting ? '⏳' : '▶️'} Run
          </button>
        </div>
      </div>
      
      <div className="cell-content">
        <textarea
          ref={textareaRef}
          className="code-editor"
          value={content}
          onChange={handleContentChange}
          onKeyDown={handleKeyDown}
          placeholder="Enter your code here..."
          style={{
            minHeight: '120px',
            fontFamily: 'Monaco, Menlo, Ubuntu Mono, monospace',
            fontSize: '14px',
            lineHeight: '1.5',
            background: '#1e1e1e',
            color: '#fff',
            border: 'none',
            outline: 'none',
            resize: 'vertical',
            width: '100%',
            padding: '12px'
          }}
        />
        
        {cell.output && (
          <div className="cell-output">
            <div style={{ 
              fontSize: '12px', 
              color: '#888', 
              marginBottom: '4px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}>
              <span>Output:</span>
            </div>
            <pre style={{ 
              margin: 0, 
              whiteSpace: 'pre-wrap',
              fontFamily: 'monospace',
              fontSize: '13px'
            }}>
              {cell.output}
            </pre>
          </div>
        )}
        
      </div>
    </div>
  );
};

export default CodeCell;