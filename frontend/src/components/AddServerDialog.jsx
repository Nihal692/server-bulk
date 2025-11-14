import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

function AddServerDialog({ open, onClose, onSubmit }) {
  const [formData, setFormData] = useState({
    name: '',
    host: '',
    port: 22,
    username: '',
    password: '',
    category: 'main_app',
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
    setFormData({
      name: '',
      host: '',
      port: 22,
      username: '',
      password: '',
      category: 'main_app',
    });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent data-testid="add-server-dialog">
        <DialogHeader>
          <DialogTitle>Add New Server</DialogTitle>
          <DialogDescription>Enter the details of the server you want to manage</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <Label htmlFor="server-name">Server Name</Label>
            <Input
              id="server-name"
              data-testid="server-name-input"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Production Server"
              required
            />
          </div>
          <div className="form-group">
            <Label htmlFor="server-host">Host/IP Address</Label>
            <Input
              id="server-host"
              data-testid="server-host-input"
              value={formData.host}
              onChange={(e) => setFormData({ ...formData, host: e.target.value })}
              placeholder="192.168.1.100"
              required
            />
          </div>
          <div className="form-group">
            <Label htmlFor="server-port">Port</Label>
            <Input
              id="server-port"
              data-testid="server-port-input"
              type="number"
              value={formData.port}
              onChange={(e) => setFormData({ ...formData, port: parseInt(e.target.value) })}
              required
            />
          </div>
          <div className="form-group">
            <Label htmlFor="server-username">Username</Label>
            <Input
              id="server-username"
              data-testid="server-username-input"
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              placeholder="root"
              required
            />
          </div>
          <div className="form-group">
            <Label htmlFor="server-password">Password</Label>
            <Input
              id="server-password"
              data-testid="server-password-input"
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder="••••••••"
            />
          </div>
          <div className="form-group">
            <Label htmlFor="server-category">Category</Label>
            <Select
              value={formData.category}
              onValueChange={(value) => setFormData({ ...formData, category: value })}
            >
              <SelectTrigger data-testid="server-category-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="main_app">Main Application</SelectItem>
                <SelectItem value="router">Router</SelectItem>
                <SelectItem value="worker">Worker</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem' }}>
            <Button type="button" variant="outline" onClick={onClose} style={{ flex: 1 }}>
              Cancel
            </Button>
            <Button type="submit" data-testid="add-server-submit-btn" style={{ flex: 1 }}>
              Add Server
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default AddServerDialog;
