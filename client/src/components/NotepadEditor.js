import React, { useState, useEffect, useRef } from 'react';

// Calculate actual changed lines (ignoring positional shifts)
// Counts: any character addition/deletion, new lines, deleted lines
// Ignores: positional shifts (same content moved up/down without modification)
const calculateActualChangedLines = (oldLines, newLines) => {
  const changedLineNumbers = new Set();
  
  // Create sets to track unique line content
  const oldLineSet = new Set(oldLines);
  const newLineSet = new Set(newLines);
  
  // Check each position in the new content
  for (let i = 0; i < newLines.length; i++) {
    const newLine = newLines[i];
    const oldLine = oldLines[i] || '';
    const lineNum = i + 1;
    
    // If content at this position is different, check if it's a real change
    if (oldLine !== newLine) {
      // Check if this is just a positional shift:
      // - oldLine exists elsewhere in newLines AND newLine exists elsewhere in oldLines
      // - This means the content just moved positions (positional shift) - ignore
      const oldLineExistsElsewhere = newLineSet.has(oldLine);
      const newLineExistsElsewhere = oldLineSet.has(newLine);
      
      // If both lines exist elsewhere, it's a positional shift - ignore
      // Otherwise, it's a real change (character addition/deletion)
      if (oldLineExistsElsewhere && newLineExistsElsewhere) {
        // Positional shift - content just moved, no actual change - ignore
        continue;
      } else {
        // Real change: character addition, deletion, or modification
        changedLineNumbers.add(lineNum);
      }
    }
  }
  
  // Check for deleted lines (lines that were in old but completely removed)
  for (let i = 0; i < oldLines.length; i++) {
    const oldLine = oldLines[i];
    
    // If old line doesn't exist in new content at all, it was deleted
    if (!newLineSet.has(oldLine)) {
      changedLineNumbers.add(i + 1);
    }
  }
  
  return Array.from(changedLineNumbers).sort((a, b) => a - b);
};

// Event types for undo/redo system
const EVENT_TYPES = {
  INSERT: 'insert',
  DELETE: 'delete',
  REPLACE: 'replace'
};

// Create an event from content change
const createEventsFromChange = (oldContent, newContent, cursorPosition) => {
  const events = [];
  
  // Simple diff algorithm: find what changed
  if (newContent.length > oldContent.length) {
    // Text was inserted
    const insertLength = newContent.length - oldContent.length;
    // Find insertion point by comparing from cursor or start
    let insertPos = cursorPosition !== undefined ? cursorPosition - insertLength : 0;
    
    // More accurate: find where the content differs
    let diffStart = 0;
    while (diffStart < oldContent.length && diffStart < newContent.length && 
           oldContent[diffStart] === newContent[diffStart]) {
      diffStart++;
    }
    
    let diffEndOld = oldContent.length;
    let diffEndNew = newContent.length;
    while (diffEndOld > diffStart && diffEndNew > diffStart &&
           oldContent[diffEndOld - 1] === newContent[diffEndNew - 1]) {
      diffEndOld--;
      diffEndNew--;
    }
    
    const insertedText = newContent.substring(diffStart, diffEndNew);
    if (insertedText) {
      events.push({
        type: EVENT_TYPES.INSERT,
        position: diffStart,
        text: insertedText,
        timestamp: Date.now()
      });
    }
  } else if (newContent.length < oldContent.length) {
    // Text was deleted
    let diffStart = 0;
    while (diffStart < oldContent.length && diffStart < newContent.length && 
           oldContent[diffStart] === newContent[diffStart]) {
      diffStart++;
    }
    
    let diffEndOld = oldContent.length;
    let diffEndNew = newContent.length;
    while (diffEndOld > diffStart && diffEndNew > diffStart &&
           oldContent[diffEndOld - 1] === newContent[diffEndNew - 1]) {
      diffEndOld--;
      diffEndNew--;
    }
    
    const deletedText = oldContent.substring(diffStart, diffEndOld);
    if (deletedText) {
      events.push({
        type: EVENT_TYPES.DELETE,
        position: diffStart,
        text: deletedText,
        timestamp: Date.now()
      });
    }
  } else if (newContent !== oldContent) {
    // Content was replaced (same length but different)
    // Treat as delete + insert
    let diffStart = 0;
    while (diffStart < oldContent.length && oldContent[diffStart] === newContent[diffStart]) {
      diffStart++;
    }
    
    let diffEnd = oldContent.length;
    while (diffEnd > diffStart && oldContent[diffEnd - 1] === newContent[diffEnd - 1]) {
      diffEnd--;
    }
    
    if (diffStart < diffEnd) {
      const deletedText = oldContent.substring(diffStart, diffEnd);
      const insertedText = newContent.substring(diffStart, diffEnd);
      
      events.push({
        type: EVENT_TYPES.DELETE,
        position: diffStart,
        text: deletedText,
        timestamp: Date.now()
      });
      
      events.push({
        type: EVENT_TYPES.INSERT,
        position: diffStart,
        text: insertedText,
        timestamp: Date.now() + 1
      });
    }
  }
  
  return events;
};

// Store content snapshots for each event for reliable undo/redo
// This avoids position calculation issues when applying events sequentially

const NotepadEditor = ({ document, onChange, currentUser, isRemoteUpdate }) => {
  const [content, setContent] = useState(document?.content || '');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const textareaRef = useRef(null);
  const lineNumbersRef = useRef(null);
  const isUpdatingFromRemoteRef = useRef(false);
  
  // Event-based undo/redo system
  // Store changes: each change contains events and the resulting content snapshot
  const changesRef = useRef([]); // Array of changes: [{ events: [...], content: '...' }, ...]
  const pointerRef = useRef(0); // Current position (0 = base, N = after N changes)
  const baseContentRef = useRef(''); // Base content (pointer = 0)
  const lastContentRef = useRef(''); // Last known content for diffing
  
  // Initialize base content on mount
  useEffect(() => {
    if (document?.content !== undefined && baseContentRef.current === '') {
      baseContentRef.current = document.content;
      lastContentRef.current = document.content;
    }
  }, [document?.content]);

  useEffect(() => {
    // Handle remote updates - always update when it's a remote update
    if (isRemoteUpdate && document?.content !== undefined) {
      console.log('🔄 Remote update detected, updating content from', content.length, 'to', document.content.length);
      setIsRefreshing(true);
      const newContent = document.content;
      setContent(newContent);
      
      // Reset undo/redo system for remote updates
      baseContentRef.current = newContent;
      changesRef.current = [];
      pointerRef.current = 0;
      lastContentRef.current = newContent;
      setEventPointer(0);
      setEventCount(0);
      setCanUndoState(false);
      setCanRedoState(false);
      
      // Update textarea value directly and prevent onChange from firing
      if (textareaRef.current && textareaRef.current.value !== newContent) {
        isUpdatingFromRemoteRef.current = true; // Prevent onChange from firing
        textareaRef.current.value = newContent;
        console.log('✅ Textarea value updated via direct assignment');
        // Reset flag after a short delay to allow value update to complete
        setTimeout(() => {
          isUpdatingFromRemoteRef.current = false;
        }, 100);
      }
      
      setTimeout(() => setIsRefreshing(false), 500);
    } else if (!isRemoteUpdate && document?.content !== undefined) {
      // Initial load: set base content if not set
      if (baseContentRef.current === '' && document.content) {
        baseContentRef.current = document.content;
        lastContentRef.current = document.content;
        setContent(document.content);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [document?.content, isRemoteUpdate]);

  useEffect(() => {
    // Sync scroll between textarea and line numbers
    const syncScroll = () => {
      if (textareaRef.current && lineNumbersRef.current) {
        lineNumbersRef.current.scrollTop = textareaRef.current.scrollTop;
      }
    };

    const textarea = textareaRef.current;
    if (textarea) {
      textarea.addEventListener('scroll', syncScroll);
      return () => textarea.removeEventListener('scroll', syncScroll);
    }
  }, []);

  // Use ref to store the debounce timer
  const debounceTimerRef = useRef(null);
  
  const [canUndoState, setCanUndoState] = useState(false);
  const [canRedoState, setCanRedoState] = useState(false);

  const handleContentChange = (e) => {
    // Skip if we're updating from a remote change
    if (isUpdatingFromRemoteRef.current) {
      console.log('⏭️ Skipping onChange - update from remote');
      return;
    }
    
    const newContent = e.target.value;
    // Use lastContentRef or fall back to baseContent or current content state
    const oldContent = lastContentRef.current || baseContentRef.current || content;
    
    // Update lastContentRef if it's empty
    if (!lastContentRef.current && baseContentRef.current) {
      lastContentRef.current = baseContentRef.current;
    }
    
    // Get cursor position if available
    const cursorPos = textareaRef.current?.selectionStart;
    
    // Create events from the change
    const newEvents = createEventsFromChange(oldContent, newContent, cursorPos);
    
    // Track changes: each user action (typing, deleting) creates a change with events and snapshot
    if (newContent !== oldContent) {
      // If pointer is not at the end, remove future changes (user is making new changes after undo)
      if (pointerRef.current < changesRef.current.length) {
        // Truncate changes array to current pointer position
        changesRef.current = changesRef.current.slice(0, pointerRef.current);
      }
      
      // Create a new change object with events and resulting content
      const newChange = {
        events: newEvents.length > 0 ? newEvents : [],
        content: newContent,
        timestamp: Date.now()
      };
      
      // Add the change
      changesRef.current.push(newChange);
      pointerRef.current = changesRef.current.length; // Move pointer to end
      setEventPointer(pointerRef.current);
      setEventCount(changesRef.current.length);
      
      // Update last content
      lastContentRef.current = newContent;
      
      console.log('📝 Change recorded:', {
        eventsInChange: newEvents.length,
        totalChanges: changesRef.current.length,
        pointer: pointerRef.current,
        contentLength: newContent.length
      });
    }
    
    setContent(newContent);
    
    // Clear previous timer
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    
    // Debounce the onChange to reduce excessive network calls
    debounceTimerRef.current = setTimeout(() => {
      // Calculate which lines actually changed (ignoring positional shifts)
      const oldLines = (document?.content || '').split('\n');
      const newLines = newContent.split('\n');
      
      const changedLines = calculateActualChangedLines(oldLines, newLines);
      
      // Only send change if there are actual changes (not just positional shifts)
      if (changedLines.length > 0) {
        console.log('📤 Sending content change:', { contentLength: newContent.length, changedLines });
        onChange(newContent, changedLines, undefined, 'edit');
      } else {
        console.log('⏭️ Skipping content change - only positional shifts detected');
      }
    }, 100); // 100ms debounce
  };
  
  // State to trigger re-renders when pointer changes
  const [eventPointer, setEventPointer] = useState(0);
  const [eventCount, setEventCount] = useState(0);

  const handleUndo = () => {
    // Move pointer back one step
    if (pointerRef.current > 0) {
      pointerRef.current--;
      setEventPointer(pointerRef.current);
      
      // Get content at this pointer position
      let newContent;
      if (pointerRef.current === 0) {
        // Pointer at base - use base content
        newContent = baseContentRef.current;
      } else {
        // Pointer after N changes - get content from change at index (pointer - 1)
        const change = changesRef.current[pointerRef.current - 1];
        newContent = change ? change.content : baseContentRef.current;
      }
      
      console.log('↶ Undo to pointer', pointerRef.current, 'Content length:', newContent.length);
      
      // Update content and textarea
      setContent(newContent);
      lastContentRef.current = newContent;
      isUpdatingFromRemoteRef.current = true;
      
      if (textareaRef.current) {
        textareaRef.current.value = newContent;
        
        // Restore cursor position to end
        setTimeout(() => {
          if (textareaRef.current) {
            textareaRef.current.selectionStart = newContent.length;
            textareaRef.current.selectionEnd = newContent.length;
          }
        }, 0);
        
        // Calculate changed lines for server sync
        const oldLines = content.split('\n');
        const newLines = newContent.split('\n');
        const changedLines = calculateActualChangedLines(oldLines, newLines);
        
        // Send change to server
        setTimeout(() => {
          isUpdatingFromRemoteRef.current = false;
          if (changedLines.length > 0) {
            onChange(newContent, changedLines, undefined, 'edit');
          }
        }, 50);
      }
    }
  };
  
  const handleRedo = () => {
    // Move pointer forward one step
    if (pointerRef.current < changesRef.current.length) {
      pointerRef.current++;
      setEventPointer(pointerRef.current);
      
      // Get content from change at this pointer position (pointer is 1-indexed, change is at pointer - 1)
      const change = changesRef.current[pointerRef.current - 1];
      
      if (!change || !change.content) {
        console.error('No change found at pointer', pointerRef.current, 'Changes:', changesRef.current.length);
        return;
      }
      
      const newContent = change.content;
      console.log('↷ Redo to pointer', pointerRef.current, 'Content length:', newContent.length);
      
      // Update content and textarea
      setContent(newContent);
      lastContentRef.current = newContent;
      isUpdatingFromRemoteRef.current = true;
      
      if (textareaRef.current) {
        textareaRef.current.value = newContent;
        
        // Restore cursor position to end
        setTimeout(() => {
          if (textareaRef.current) {
            textareaRef.current.selectionStart = newContent.length;
            textareaRef.current.selectionEnd = newContent.length;
          }
        }, 0);
        
        // Calculate changed lines for server sync
        const oldLines = content.split('\n');
        const newLines = newContent.split('\n');
        const changedLines = calculateActualChangedLines(oldLines, newLines);
        
        // Send change to server
        setTimeout(() => {
          isUpdatingFromRemoteRef.current = false;
          if (changedLines.length > 0) {
            onChange(newContent, changedLines, undefined, 'edit');
          }
        }, 50);
      }
    }
  };
  
  // Update undo/redo button states based on pointer position
  useEffect(() => {
    const canUndo = pointerRef.current > 0;
    const canRedo = pointerRef.current < changesRef.current.length;
    setCanUndoState(canUndo);
    setCanRedoState(canRedo);
  }, [eventPointer, eventCount, content]);
  
  // Initialize/reset changes when document content changes from server (remote update)
  useEffect(() => {
    if (isRemoteUpdate && document?.content !== undefined) {
      // Remote update: completely reset the undo/redo system
      const newContent = document.content;
      baseContentRef.current = newContent;
      changesRef.current = [];
      pointerRef.current = 0;
      lastContentRef.current = newContent;
      setEventPointer(0);
      setEventCount(0);
      setCanUndoState(false);
      setCanRedoState(false);
      console.log('🔄 Reset undo/redo system due to remote update');
    }
  }, [isRemoteUpdate, document?.content]);
  
  // Handle keyboard shortcuts for undo/redo
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Only handle if textarea is focused
      if (document.activeElement === textareaRef.current) {
        // Ctrl+Z or Cmd+Z for undo
        if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
          e.preventDefault();
          handleUndo();
        }
        // Ctrl+Y or Cmd+Shift+Z for redo
        if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
          e.preventDefault();
          handleRedo();
        }
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [content]);

  const getLineNumbers = () => {
    const lines = content.split('\n');
    return lines.map((_, index) => index + 1);
  };

  const lineNumbers = getLineNumbers();
  

  return (
    <div className="middle-panel">
      <div className="editor-header">
        <div className="file-name">{document?.name || 'untitled.txt'}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {isRefreshing && (
            <div style={{
              backgroundColor: '#4caf50',
              color: 'white',
              padding: '4px 8px',
              borderRadius: '4px',
              fontSize: '12px'
            }}>
              🔄 Updating...
            </div>
          )}
          {/* Undo/Redo Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <button
              onClick={handleUndo}
              disabled={!canUndoState}
              title="Undo (Ctrl+Z)"
              style={{
                padding: '6px 10px',
                backgroundColor: canUndoState ? '#404040' : '#2d2d2d',
                color: canUndoState ? '#fff' : '#666',
                border: 'none',
                borderRadius: '4px',
                cursor: canUndoState ? 'pointer' : 'not-allowed',
                fontSize: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'background-color 0.2s',
                minWidth: '32px',
                lineHeight: '1'
              }}
              onMouseEnter={(e) => {
                if (canUndoState) {
                  e.target.style.backgroundColor = '#555';
                }
              }}
              onMouseLeave={(e) => {
                if (canUndoState) {
                  e.target.style.backgroundColor = '#404040';
                }
              }}
            >
              ↶
            </button>
            <button
              onClick={handleRedo}
              disabled={!canRedoState}
              title="Redo (Ctrl+Y)"
              style={{
                padding: '6px 10px',
                backgroundColor: canRedoState ? '#404040' : '#2d2d2d',
                color: canRedoState ? '#fff' : '#666',
                border: 'none',
                borderRadius: '4px',
                cursor: canRedoState ? 'pointer' : 'not-allowed',
                fontSize: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'background-color 0.2s',
                minWidth: '32px',
                lineHeight: '1'
              }}
              onMouseEnter={(e) => {
                if (canRedoState) {
                  e.target.style.backgroundColor = '#555';
                }
              }}
              onMouseLeave={(e) => {
                if (canRedoState) {
                  e.target.style.backgroundColor = '#404040';
                }
              }}
            >
              ↷
            </button>
          </div>
        </div>
      </div>
      
      <div style={{ 
        display: 'flex', 
        flex: 1, 
        overflow: 'hidden',
        position: 'relative',
        opacity: isRefreshing ? 0.7 : 1,
        transition: 'opacity 0.3s ease'
      }}>
        {/* Line Numbers */}
        <div
          ref={lineNumbersRef}
          style={{
            width: '50px',
            backgroundColor: '#252526',
            color: '#858585',
            fontFamily: 'Monaco, Menlo, Ubuntu Mono, monospace',
            fontSize: '14px',
            lineHeight: '21px',
            padding: '12px 8px',
            textAlign: 'right',
            userSelect: 'none',
            overflowY: 'auto',
            overflowX: 'hidden',
            borderRight: '1px solid #404040'
          }}
        >
          {lineNumbers.map(num => (
            <div key={num} style={{ minHeight: '21px' }}>
              {num}
            </div>
          ))}
        </div>
        
        {/* Text Editor */}
        <textarea
          ref={textareaRef}
          className="code-editor"
          value={content}
          onChange={handleContentChange}
          placeholder="Start typing..."
          style={{
            flex: 1,
            fontFamily: 'Monaco, Menlo, Ubuntu Mono, monospace',
            fontSize: '14px',
            lineHeight: '21px',
            background: '#1e1e1e',
            color: '#fff',
            border: 'none',
            outline: 'none',
            resize: 'none',
            padding: '12px',
            tabSize: 2,
            whiteSpace: 'pre',
            overflowWrap: 'normal',
            overflowY: 'auto',
            overflowX: 'auto'
          }}
        />
      </div>
    </div>
  );
};

export default NotepadEditor;

