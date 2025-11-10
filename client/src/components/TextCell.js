import React, { useState, useEffect } from 'react';

const TextCell = ({ cell, cellNumber, onChange, currentUser, isRemoteUpdate, onAddCell, onDeleteCell }) => {
  const [content, setContent] = useState(cell.content || '');
  const [isEditing, setIsEditing] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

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

  const handleDoubleClick = () => {
    setIsEditing(true);
  };

  const handleBlur = () => {
    setIsEditing(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      setIsEditing(false);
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
        <span className="cell-type">TEXT</span>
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
          <span style={{ fontSize: '12px', color: '#888' }}>
            Double-click to edit
          </span>
        </div>
      </div>
      
      <div className="cell-content">
        {isEditing ? (
          <textarea
            className="code-editor"
            value={content}
            onChange={handleContentChange}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            placeholder="Enter your text here..."
            autoFocus
            style={{
              minHeight: '80px',
              fontFamily: 'inherit',
              fontSize: '14px',
              lineHeight: '1.6',
              background: '#1e1e1e',
              color: '#fff',
              border: 'none',
              outline: 'none',
              resize: 'vertical',
              width: '100%',
              padding: '12px'
            }}
          />
        ) : (
          <div 
            className="text-content"
            onDoubleClick={handleDoubleClick}
            style={{
              cursor: 'pointer',
              padding: '12px',
              minHeight: '40px',
              lineHeight: '1.6',
              color: '#ccc'
            }}
          >
            {content || 'Double-click to add text...'}
          </div>
        )}
      </div>
    </div>
  );
};

export default TextCell;


