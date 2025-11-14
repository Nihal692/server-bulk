import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import axios from 'axios';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function BroadcastModal({ open, onClose, servers }) {
  const [command, setCommand] = useState('');
  const [selectedServers, setSelectedServers] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  const handleServerToggle = (serverId) => {
    setSelectedServers((prev) =>
      prev.includes(serverId) ? prev.filter((id) => id !== serverId) : [...prev, serverId]
    );
  };

  const handleSelectAll = () => {
    if (selectedServers.length === servers.length) {
      setSelectedServers([]);
    } else {
      setSelectedServers(servers.map((s) => s.id));
    }
  };

  const handleBroadcast = async () => {
    if (!command.trim()) {
      toast.error('Please enter a command');
      return;
    }
    if (selectedServers.length === 0) {
      toast.error('Please select at least one server');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(`${API}/servers/broadcast`, {
        command,
        server_ids: selectedServers,
      });
      setResults(response.data.results);
      toast.success(`Command executed on ${selectedServers.length} server(s)`);
    } catch (error) {
      toast.error('Failed to broadcast command');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setCommand('');
    setSelectedServers([]);
    setResults([]);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl" data-testid="broadcast-modal">
        <DialogHeader>
          <DialogTitle>Broadcast Command</DialogTitle>
          <DialogDescription>
            Execute a command on multiple servers simultaneously
          </DialogDescription>
        </DialogHeader>
        <div className="broadcast-content">
          <div className="form-group">
            <Label htmlFor="broadcast-command">Command</Label>
            <Input
              id="broadcast-command"
              data-testid="broadcast-command-input"
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              placeholder="ls -la"
            />
          </div>

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <Label>Select Servers</Label>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSelectAll}
                data-testid="select-all-btn"
              >
                {selectedServers.length === servers.length ? 'Deselect All' : 'Select All'}
              </Button>
            </div>
            <ScrollArea className="server-selection">
              {servers.length === 0 ? (
                <div style={{ padding: '1rem', textAlign: 'center', color: '#94a3b8' }}>
                  No servers available
                </div>
              ) : (
                servers.map((server) => (
                  <div key={server.id} className="server-checkbox">
                    <Checkbox
                      id={`server-${server.id}`}
                      checked={selectedServers.includes(server.id)}
                      onCheckedChange={() => handleServerToggle(server.id)}
                      data-testid={`server-checkbox-${server.id}`}
                    />
                    <label htmlFor={`server-${server.id}`} style={{ cursor: 'pointer', flex: 1 }}>
                      <div style={{ color: 'white', fontWeight: 600 }}>{server.name}</div>
                      <div style={{ fontSize: '0.875rem', color: '#94a3b8' }}>
                        {server.host}:{server.port} ({server.category.replace('_', ' ')})
                      </div>
                    </label>
                  </div>
                ))
              )}
            </ScrollArea>
          </div>

          <Button
            onClick={handleBroadcast}
            disabled={loading}
            data-testid="execute-broadcast-btn"
            style={{ width: '100%' }}
          >
            {loading ? 'Executing...' : `Execute on ${selectedServers.length} server(s)`}
          </Button>

          {results.length > 0 && (
            <div className="broadcast-results" data-testid="broadcast-results">
              <h4 style={{ color: 'white', marginBottom: '0.75rem', fontWeight: 600 }}>Results:</h4>
              {results.map((result, index) => (
                <div key={index} className="result-item">
                  <div className="result-server">{result.server_name}</div>
                  <div className="result-output">{result.output}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default BroadcastModal;
