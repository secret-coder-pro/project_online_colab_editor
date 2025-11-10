import React, { useState } from 'react';
import CodeCell from './CodeCell';
import TextCell from './TextCell';

const NotebookEditor = ({ notebook, onCellChange, onExecuteCell, currentUser, remoteUpdateCellId, onAddCell, onDeleteCell }) => {
  const [isRunning, setIsRunning] = useState(false);

  const handleRunAll = async () => {
    if (!notebook) return;
    
    setIsRunning(true);
    
    // Execute all code cells in sequence
    for (const cell of notebook.cells) {
      if (cell.type === 'code' && cell.content.trim()) {
        onExecuteCell(cell.id, cell.content);
        // Add a small delay between executions
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
    
    setIsRunning(false);
  };

  if (!notebook) {
    return (
      <div className="middle-panel">
        <div style={{ 
          display: 'flex', 
          justifyContent: 'center', 
          alignItems: 'center', 
          height: '100%',
          color: '#888'
        }}>
          Loading notebook...
        </div>
      </div>
    );
  }

  return (
    <div className="middle-panel">
      <div className="editor-header">
        <div className="file-name">{notebook.name}</div>
        <button 
          className="run-all-btn"
          onClick={handleRunAll}
          disabled={isRunning}
        >
          ▶️ Run All
        </button>
      </div>
      
      <div className="notebook-container">
        {notebook.cells.map((cell, index) => (
          <div key={cell.id}>
            {cell.type === 'code' ? (
              <CodeCell
                cell={cell}
                cellNumber={index + 1}
                onChange={(content) => onCellChange(cell.id, content, 'code')}
                onExecute={(code) => onExecuteCell(cell.id, code)}
                currentUser={currentUser}
                isRemoteUpdate={remoteUpdateCellId === cell.id}
                onAddCell={onAddCell}
                onDeleteCell={onDeleteCell}
              />
            ) : (
              <TextCell
                cell={cell}
                cellNumber={index + 1}
                onChange={(content) => onCellChange(cell.id, content, 'text')}
                currentUser={currentUser}
                isRemoteUpdate={remoteUpdateCellId === cell.id}
                onAddCell={onAddCell}
                onDeleteCell={onDeleteCell}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default NotebookEditor;


