import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LogOut, Plus, Server } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';
import ServerList from './ServerList';
import AddServerDialog from './AddServerDialog';
import TerminalModal from './TerminalModal';
import FileBrowserModal from './FileBrowserModal';
import BroadcastModal from './BroadcastModal';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function Dashboard({ username, onLogout }) {
  const [servers, setServers] = useState([]);
  const [filteredServers, setFilteredServers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddServer, setShowAddServer] = useState(false);
  const [selectedServer, setSelectedServer] = useState(null);
  const [showTerminal, setShowTerminal] = useState(false);
  const [showFileBrowser, setShowFileBrowser] = useState(false);
  const [showBroadcast, setShowBroadcast] = useState(false);
  const [activeTab, setActiveTab] = useState('all');

  useEffect(() => {
    fetchServers();
  }, []);

  useEffect(() => {
    filterServers();
  }, [activeTab, servers]);

  const fetchServers = async () => {
    try {
      const response = await axios.get(`${API}/servers`);
      setServers(response.data);
    } catch (error) {
      toast.error('Failed to fetch servers');
    } finally {
      setLoading(false);
    }
  };

  const filterServers = () => {
    if (activeTab === 'all') {
      setFilteredServers(servers);
    } else {
      setFilteredServers(servers.filter(s => s.category === activeTab));
    }
  };

  const handleAddServer = async (serverData) => {
    try {
      await axios.post(`${API}/servers`, serverData);
      toast.success('Server added successfully');
      fetchServers();
      setShowAddServer(false);
    } catch (error) {
      toast.error('Failed to add server');
    }
  };

  const handleDeleteServer = async (serverId) => {
    try {
      await axios.delete(`${API}/servers/${serverId}`);
      toast.success('Server deleted');
      fetchServers();
    } catch (error) {
      toast.error('Failed to delete server');
    }
  };

  const handleOpenTerminal = (server) => {
    setSelectedServer(server);
    setShowTerminal(true);
  };

  const handleOpenFileBrowser = (server) => {
    setSelectedServer(server);
    setShowFileBrowser(true);
  };

  return (
    <div className="dashboard" data-testid="dashboard">
      <div className="dashboard-header">
        <div className="header-content">
          <div className="header-left">
            <div className="logo-small">
              <Server size={32} />
            </div>
            <div>
              <h1 className="dashboard-title">Server Fleet Manager</h1>
              <p className="dashboard-subtitle">Welcome back, {username}</p>
            </div>
          </div>
          <div className="header-right">
            <Button
              onClick={() => setShowBroadcast(true)}
              variant="outline"
              className="broadcast-btn"
              data-testid="broadcast-btn"
            >
              Broadcast Command
            </Button>
            <Button
              onClick={() => setShowAddServer(true)}
              className="add-server-btn"
              data-testid="add-server-btn"
            >
              <Plus size={20} /> Add Server
            </Button>
            <Button
              onClick={onLogout}
              variant="outline"
              className="logout-btn"
              data-testid="logout-btn"
            >
              <LogOut size={20} /> Logout
            </Button>
          </div>
        </div>
      </div>

      <div className="dashboard-content">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="server-tabs">
          <TabsList className="category-tabs">
            <TabsTrigger value="all" data-testid="tab-all">All Servers ({servers.length})</TabsTrigger>
            <TabsTrigger value="main_app" data-testid="tab-main-app">
              Main Applications ({servers.filter(s => s.category === 'main_app').length})
            </TabsTrigger>
            <TabsTrigger value="router" data-testid="tab-router">
              Routers ({servers.filter(s => s.category === 'router').length})
            </TabsTrigger>
            <TabsTrigger value="worker" data-testid="tab-worker">
              Workers ({servers.filter(s => s.category === 'worker').length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value={activeTab} className="tab-content">
            {loading ? (
              <div className="loading-state">Loading servers...</div>
            ) : filteredServers.length === 0 ? (
              <Card className="empty-state">
                <CardHeader>
                  <CardTitle>No Servers Found</CardTitle>
                  <CardDescription>
                    {activeTab === 'all'
                      ? 'Add your first server to get started'
                      : `No servers in the ${activeTab.replace('_', ' ')} category`}
                  </CardDescription>
                </CardHeader>
              </Card>
            ) : (
              <ServerList
                servers={filteredServers}
                onOpenTerminal={handleOpenTerminal}
                onOpenFileBrowser={handleOpenFileBrowser}
                onDelete={handleDeleteServer}
              />
            )}
          </TabsContent>
        </Tabs>
      </div>

      <AddServerDialog
        open={showAddServer}
        onClose={() => setShowAddServer(false)}
        onSubmit={handleAddServer}
      />

      {selectedServer && (
        <>
          <TerminalModal
            open={showTerminal}
            onClose={() => setShowTerminal(false)}
            server={selectedServer}
          />
          <FileBrowserModal
            open={showFileBrowser}
            onClose={() => setShowFileBrowser(false)}
            server={selectedServer}
          />
        </>
      )}

      <BroadcastModal
        open={showBroadcast}
        onClose={() => setShowBroadcast(false)}
        servers={servers}
      />
    </div>
  );
}

export default Dashboard;
