import React from 'react';

const LeftPanel = ({ users, activeTab, onTabChange, currentUser, onStatusChange }) => {
  const getStatusColor = (status) => {
    switch (status) {
      case 'online': return '#4caf50';
      case 'away': return '#ff9800';
      case 'offline': return '#666';
      default: return '#666';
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

  return (
    <div className="left-panel">
      <div className="panel-tabs">
        <button
          className={`panel-tab ${activeTab === 'connected' ? 'active' : ''}`}
          onClick={() => onTabChange('connected')}
        >
          Connected
        </button>
        <button
          className={`panel-tab ${activeTab === 'files' ? 'active' : ''}`}
          onClick={() => onTabChange('files')}
        >
          Files
        </button>
      </div>
      
      <div className="panel-content">
        {activeTab === 'connected' && (
          <div className="user-list">
            {users
              .filter(user => user.status === 'online' || user.status === 'away')
              .map(user => (
                <div key={user.id} className="user-item">
                  <div 
                    className="user-avatar"
                    style={{ backgroundColor: user.color }}
                  >
                    {getInitials(user.username)}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 500, fontSize: '14px' }}>
                      {user.username}
                    </div>
                    <div style={{ fontSize: '12px', color: '#888' }}>
                      {user.status}
                    </div>
                  </div>
                  <div 
                    className="user-status"
                    style={{ backgroundColor: getStatusColor(user.status) }}
                  />
                </div>
              ))}
            
            {currentUser && (
              <div style={{ marginTop: '16px', padding: '8px', backgroundColor: '#404040', borderRadius: '6px' }}>
                <div style={{ fontSize: '12px', color: '#888', marginBottom: '8px' }}>
                  Your Status:
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {['online', 'away'].map(status => (
                    <button
                      key={status}
                      onClick={() => onStatusChange(status)}
                      style={{
                        padding: '4px 8px',
                        borderRadius: '4px',
                        border: 'none',
                        backgroundColor: currentUser.status === status ? '#007acc' : '#555',
                        color: 'white',
                        cursor: 'pointer',
                        fontSize: '12px',
                        textTransform: 'capitalize'
                      }}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        
        {activeTab === 'files' && (
          <div>
            <div style={{ fontSize: '14px', color: '#888', marginBottom: '12px' }}>
              Files
            </div>
            <div style={{ 
              padding: '8px 12px', 
              backgroundColor: '#404040', 
              borderRadius: '6px',
              fontSize: '14px',
              color: '#fff'
            }}>
              📄 notebook.ipynb
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default LeftPanel;









