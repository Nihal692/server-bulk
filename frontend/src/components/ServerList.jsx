import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Terminal, FolderOpen, Trash2, Globe } from 'lucide-react';

function ServerList({ servers, onOpenTerminal, onOpenFileBrowser, onDelete }) {
  return (
    <div className="server-grid">
      {servers.map((server) => (
        <Card key={server.id} className="server-card" data-testid={`server-card-${server.id}`}>
          <CardHeader className="server-header">
            <div>
              <h3 className="server-name" data-testid={`server-name-${server.id}`}>{server.name}</h3>
              <span className="server-category" data-testid={`server-category-${server.id}`}>
                {server.category.replace('_', ' ')}
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="server-info">
              <div className="server-info-item">
                <Globe size={16} />
                <span data-testid={`server-host-${server.id}`}>{server.host}:{server.port}</span>
              </div>
              <div className="server-info-item">
                <span>User: <strong>{server.username}</strong></span>
              </div>
            </div>
            <div className="server-actions">
              <Button
                variant="outline"
                className="action-btn terminal-btn"
                onClick={() => onOpenTerminal(server)}
                data-testid={`terminal-btn-${server.id}`}
              >
                <Terminal size={16} /> Terminal
              </Button>
              <Button
                variant="outline"
                className="action-btn files-btn"
                onClick={() => onOpenFileBrowser(server)}
                data-testid={`files-btn-${server.id}`}
              >
                <FolderOpen size={16} /> Files
              </Button>
              <Button
                variant="outline"
                className="action-btn delete-btn"
                onClick={() => onDelete(server.id)}
                data-testid={`delete-btn-${server.id}`}
              >
                <Trash2 size={16} /> Delete
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default ServerList;
