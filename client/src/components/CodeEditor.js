import React, { useState, useEffect, useRef } from 'react';
import Editor from '@monaco-editor/react';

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

// Create events from content change
const createEventsFromChange = (oldContent, newContent, cursorPosition) => {
  const events = [];
  
  if (oldContent === newContent) {
    return events; // No change
  }
  
  // Find the common prefix and suffix
  let prefixLen = 0;
  while (prefixLen < oldContent.length && prefixLen < newContent.length && 
         oldContent[prefixLen] === newContent[prefixLen]) {
    prefixLen++;
  }
  
  let suffixLen = 0;
  while (suffixLen < (oldContent.length - prefixLen) && 
         suffixLen < (newContent.length - prefixLen) &&
         oldContent[oldContent.length - 1 - suffixLen] === newContent[newContent.length - 1 - suffixLen]) {
    suffixLen++;
  }
  
  // Calculate what was deleted and inserted
  const oldMiddle = oldContent.substring(prefixLen, oldContent.length - suffixLen);
  const newMiddle = newContent.substring(prefixLen, newContent.length - suffixLen);
  
  // If something was deleted
  if (oldMiddle.length > 0) {
    events.push({
      type: EVENT_TYPES.DELETE,
      position: prefixLen,
      text: oldMiddle,
      timestamp: Date.now()
    });
  }
  
  // If something was inserted (after deletion, if any)
  if (newMiddle.length > 0) {
    // Position for insert: after deletion, it's still at prefixLen
    events.push({
      type: EVENT_TYPES.INSERT,
      position: prefixLen,
      text: newMiddle,
      timestamp: Date.now() + (oldMiddle.length > 0 ? 1 : 0)
    });
  }
  
  return events;
};

const CodeEditor = ({ document, onChange, currentUser, isRemoteUpdate, onExecute }) => {
  const [content, setContent] = useState(document?.content || '');
  const [language, setLanguage] = useState(document?.language || 'python');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [output, setOutput] = useState(document?.output || '');
  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const debounceTimerRef = useRef(null);
  const isUpdatingFromRemoteRef = useRef(false);
  const isPerformingUndoRedoRef = useRef(false);
  
  // Event-based undo/redo system
  // Store changes: each change contains events and the resulting content snapshot
  const changesRef = useRef([]); // Array of changes: [{ events: [...], content: '...' }, ...]
  const pointerRef = useRef(0); // Current position (0 = base, N = after N changes)
  const baseContentRef = useRef(''); // Base content (pointer = 0)
  const lastContentRef = useRef(''); // Last known content for diffing
  
  // State to trigger re-renders when pointer changes
  const [eventPointer, setEventPointer] = useState(0);
  const [eventCount, setEventCount] = useState(0);

  // Initialize base content on mount
  useEffect(() => {
    if (document?.content !== undefined && baseContentRef.current === '') {
      baseContentRef.current = document.content;
      lastContentRef.current = document.content;
    }
  }, [document?.content]);

  useEffect(() => {
    // Handle remote updates
    if (isRemoteUpdate && document?.content !== undefined) {
      console.log('🔄 Remote update detected, updating content from', content.length, 'to', document.content.length);
      setIsRefreshing(true);
      const newContent = document.content;
      setContent(newContent);
      setLanguage(document.language || 'python');
      setOutput(document.output || '');
      
      // Reset undo/redo system for remote updates
      baseContentRef.current = newContent;
      changesRef.current = [];
      pointerRef.current = 0;
      lastContentRef.current = newContent;
      setEventPointer(0);
      setEventCount(0);
      
      // Force Monaco Editor to update using setValue
      if (editorRef.current && editorRef.current.getValue() !== newContent) {
        isUpdatingFromRemoteRef.current = true; // Prevent onChange from firing
        editorRef.current.setValue(newContent);
        console.log('✅ Monaco Editor value updated via setValue');
        // Reset flag after a short delay to allow setValue to complete
        setTimeout(() => {
          isUpdatingFromRemoteRef.current = false;
        }, 100);
      }
      
      setTimeout(() => setIsRefreshing(false), 500);
    } 
    // Handle initial load
    else if (!isRemoteUpdate && document?.content !== undefined) {
      // Initial load: set base content if not set
      if (baseContentRef.current === '' && document.content) {
        baseContentRef.current = document.content;
        lastContentRef.current = document.content;
        setContent(document.content);
      }
      
      setLanguage(document.language || 'python');
      setOutput(document.output || '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [document?.content, document?.language, document?.output, isRemoteUpdate]);

  const handleEditorChange = (value) => {
    // Skip if we're updating from a remote change or undo/redo
    if (isUpdatingFromRemoteRef.current) {
      console.log('⏭️ Skipping onChange - update from remote');
      return;
    }
    
    const newContent = value || '';
    // Use lastContentRef or fall back to baseContent or current content state
    const oldContent = lastContentRef.current || baseContentRef.current || content;
    
    // Update lastContentRef if it's empty
    if (!lastContentRef.current && baseContentRef.current) {
      lastContentRef.current = baseContentRef.current;
    }
    
    // Get cursor position from Monaco editor if available
    let cursorPos = undefined;
    if (editorRef.current) {
      const position = editorRef.current.getPosition();
      if (position) {
        // Convert line/column to character position
        const model = editorRef.current.getModel();
        if (model) {
          cursorPos = model.getOffsetAt(position);
        }
      }
    }
    
    // Create events from the change
    const newEvents = createEventsFromChange(oldContent, newContent, cursorPos);
    
    // Track changes: each user action (typing, deleting) creates a change with events and snapshot
    if (newContent !== oldContent) {
      // If pointer is not at the end, remove future changes (user is making new changes after undo)
      if (pointerRef.current < changesRef.current.length) {
        console.log('✂️ Truncating future changes. Pointer:', pointerRef.current, 'Changes:', changesRef.current.length);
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
        contentLength: newContent.length,
        oldLength: oldContent.length
      });
    }
    
    setContent(newContent);
    
    const oldLines = (document?.content || '').split('\n');
    const newLines = newContent.split('\n');
    const changedLines = calculateActualChangedLines(oldLines, newLines);
    
    // Clear previous timer
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    
    // Debounce the onChange to reduce excessive network calls
    debounceTimerRef.current = setTimeout(() => {
      // Only send change if there are actual changes (not just positional shifts)
      if (changedLines.length > 0) {
        console.log('📤 Sending content change:', { contentLength: newContent.length, changedLines });
        onChange(newContent, changedLines, language, 'edit');
      } else {
        console.log('⏭️ Skipping content change - only positional shifts detected');
      }
    }, 300); // 300ms debounce for better performance
  };

  const handleLanguageChange = (newLanguage) => {
    setLanguage(newLanguage);
    onChange(content, [], newLanguage, 'edit');
  };

  const handleExecute = async () => {
    if (!content.trim() || isExecuting) return;
    
    setIsExecuting(true);
    setOutput('Executing...');
    
    if (onExecute) {
      onExecute(content, language);
    }
  };
  
  useEffect(() => {
    // Update output when document.output changes
    if (document?.output !== undefined) {
      setOutput(document.output);
      setIsExecuting(false);
    }
  }, [document?.output]);

  // Event-based undo/redo handlers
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
      
      // Update editor content
      if (editorRef.current) {
        isPerformingUndoRedoRef.current = true;
        isUpdatingFromRemoteRef.current = true;
        
        editorRef.current.setValue(newContent);
        setContent(newContent);
        lastContentRef.current = newContent;
        
        // Calculate changed lines for server sync
        const oldLines = content.split('\n');
        const newLines = newContent.split('\n');
        const changedLines = calculateActualChangedLines(oldLines, newLines);
        
        // Send change to server
        setTimeout(() => {
          isUpdatingFromRemoteRef.current = false;
          if (changedLines.length > 0) {
            onChange(newContent, changedLines, language, 'edit');
          }
          setTimeout(() => {
            isPerformingUndoRedoRef.current = false;
          }, 50);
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
      
      // Update editor content
      if (editorRef.current) {
        isPerformingUndoRedoRef.current = true;
        isUpdatingFromRemoteRef.current = true;
        
        editorRef.current.setValue(newContent);
        setContent(newContent);
        lastContentRef.current = newContent;
        
        // Calculate changed lines for server sync
        const oldLines = content.split('\n');
        const newLines = newContent.split('\n');
        const changedLines = calculateActualChangedLines(oldLines, newLines);
        
        // Send change to server
        setTimeout(() => {
          isUpdatingFromRemoteRef.current = false;
          if (changedLines.length > 0) {
            onChange(newContent, changedLines, language, 'edit');
          }
          setTimeout(() => {
            isPerformingUndoRedoRef.current = false;
          }, 50);
        }, 50);
      }
    }
  };

  const handleEditorDidMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    
    // Configure editor
    editor.updateOptions({
      fontSize: 14,
      lineHeight: 21,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      automaticLayout: true,
      readOnly: false
    });
    
    // Add keyboard shortcut for execution (Ctrl+Enter or Cmd+Enter)
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      handleExecute();
    });
    
    // Override undo/redo to use document history instead of Monaco's built-in
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyZ, () => {
      handleUndo();
    });
    
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyY, () => {
      handleRedo();
    });
    
    // Also handle Cmd+Shift+Z for redo on Mac
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyZ, () => {
      handleRedo();
    });
  };
  
  // Update button states based on pointer position
  const [undoAvailable, setUndoAvailable] = useState(false);
  const [redoAvailable, setRedoAvailable] = useState(false);
  
  useEffect(() => {
    const canUndo = pointerRef.current > 0;
    const canRedo = pointerRef.current < changesRef.current.length;
    setUndoAvailable(canUndo);
    setRedoAvailable(canRedo);
  }, [eventPointer, eventCount, content]);

  return (
    <div className="middle-panel">
      <div className="editor-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div className="file-name">{document?.name || 'untitled.py'}</div>
          <select
            value={language}
            onChange={(e) => handleLanguageChange(e.target.value)}
            style={{
              padding: '4px 8px',
              backgroundColor: '#2d2d2d',
              color: '#fff',
              border: '1px solid #404040',
              borderRadius: '4px',
              fontSize: '12px',
              cursor: 'pointer'
            }}
          >
            <option value="python">Python</option>
            <option value="java">Java</option>
            <option value="javascript">JavaScript</option>
            <option value="plaintext">Plain Text</option>
          </select>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {currentUser?.role === 'owner' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#888' }}>
              👑 Owner
            </div>
          )}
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', borderRight: '1px solid #404040', paddingRight: '8px', marginRight: '4px' }}>
            <button
              onClick={handleUndo}
              disabled={!undoAvailable}
              title="Undo (Ctrl+Z)"
              style={{
                padding: '6px 10px',
                backgroundColor: undoAvailable ? '#404040' : '#2d2d2d',
                color: undoAvailable ? '#fff' : '#666',
                border: 'none',
                borderRadius: '4px',
                cursor: undoAvailable ? 'pointer' : 'not-allowed',
                fontSize: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'background-color 0.2s',
                minWidth: '32px',
                lineHeight: '1'
              }}
              onMouseEnter={(e) => {
                if (undoAvailable) {
                  e.target.style.backgroundColor = '#555';
                }
              }}
              onMouseLeave={(e) => {
                if (undoAvailable) {
                  e.target.style.backgroundColor = '#404040';
                }
              }}
            >
              ↶
            </button>
            <button
              onClick={handleRedo}
              disabled={!redoAvailable}
              title="Redo (Ctrl+Y)"
              style={{
                padding: '6px 10px',
                backgroundColor: redoAvailable ? '#404040' : '#2d2d2d',
                color: redoAvailable ? '#fff' : '#666',
                border: 'none',
                borderRadius: '4px',
                cursor: redoAvailable ? 'pointer' : 'not-allowed',
                fontSize: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'background-color 0.2s',
                minWidth: '32px',
                lineHeight: '1'
              }}
              onMouseEnter={(e) => {
                if (redoAvailable) {
                  e.target.style.backgroundColor = '#555';
                }
              }}
              onMouseLeave={(e) => {
                if (redoAvailable) {
                  e.target.style.backgroundColor = '#404040';
                }
              }}
            >
              ↷
            </button>
          </div>
          <button
            onClick={handleExecute}
            disabled={isExecuting || !content.trim()}
            style={{
              padding: '6px 12px',
              backgroundColor: isExecuting ? '#666' : '#4caf50',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: isExecuting ? 'not-allowed' : 'pointer',
              fontSize: '13px',
              fontWeight: '500',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            {isExecuting ? '⏳' : '▶️'} Run Code
          </button>
        </div>
      </div>
      
      <div style={{ 
        display: 'flex', 
        flexDirection: 'column',
        flex: 1, 
        overflow: 'hidden',
        opacity: isRefreshing ? 0.7 : 1,
        transition: 'opacity 0.3s ease'
      }}>
        {/* Monaco Editor */}
        <div style={{ flex: 1, minHeight: 0 }}>
          <Editor
            height="100%"
            language={language}
            value={content}
            onChange={handleEditorChange}
            onMount={handleEditorDidMount}
            theme="vs-dark"
            options={{
              fontSize: 14,
              lineHeight: 21,
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              automaticLayout: true,
              wordWrap: 'on',
              tabSize: 2,
              insertSpaces: true,
              renderWhitespace: 'selection',
              formatOnPaste: true,
              formatOnType: true
            }}
          />
        </div>
        
        {/* Output Panel */}
        {(output || isExecuting) && (
          <div style={{
            borderTop: '1px solid #404040',
            backgroundColor: '#1a1a1a',
            padding: '12px',
            maxHeight: '200px',
            overflowY: 'auto',
            fontFamily: 'Monaco, Menlo, Ubuntu Mono, monospace',
            fontSize: '13px'
          }}>
            <div style={{ 
              fontSize: '12px', 
              color: '#888', 
              marginBottom: '8px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}>
              <span>📊 Output:</span>
            </div>
            <pre style={{ 
              margin: 0, 
              whiteSpace: 'pre-wrap',
              color: output.includes('Error') || output.includes('error') || output.includes('Compilation Error') 
                ? '#ff6b6b' 
                : '#4caf50',
              fontFamily: 'monospace'
            }}>
              {output || 'Executing...'}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};

export default CodeEditor;

