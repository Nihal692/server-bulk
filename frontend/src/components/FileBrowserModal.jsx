import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Folder, File, ChevronRight } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function FileBrowserModal({ open, onClose, server }) {
  const [currentPath, setCurrentPath] = useState('/');
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (open) {
      loadFiles(currentPath);
    }
  }, [open, currentPath, server]);

  const loadFiles = async (path) => {
    setLoading(true);
    try {
      const response = await axios.get(`${API}/servers/${server.id}/files`, {
        params: { path },
      });
      setFiles(response.data.files);
      setCurrentPath(response.data.path);
    } catch (error) {
      toast.error('Failed to load files');
    } finally {
      setLoading(false);
    }
  };

  const handleFileClick = (file) => {
    if (file.type === 'directory') {
      const newPath = currentPath === '/' ? `/${file.name}` : `${currentPath}/${file.name}`;
      setCurrentPath(newPath);
    }
  };

  const formatSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl" data-testid="file-browser-modal">
        <DialogHeader>
          <DialogTitle>File Browser - {server.name}</DialogTitle>
        </DialogHeader>
        <div className="file-browser">
          <div className="file-path" data-testid="current-path">
            <ChevronRight size={16} /> {currentPath}
          </div>
          <div className="file-list">
            {loading ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8' }}>
                Loading files...
              </div>
            ) : files.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8' }}>
                No files found
              </div>
            ) : (
              files.map((file, index) => (
                <div
                  key={index}
                  className="file-item"
                  onClick={() => handleFileClick(file)}
                  data-testid={`file-item-${file.name}`}
                >
                  <div className="file-icon">
                    {file.type === 'directory' ? <Folder size={20} /> : <File size={20} />}
                  </div>
                  <div className="file-info">
                    <div className="file-name">{file.name}</div>
                    <div className="file-details">
                      {file.type === 'file' ? formatSize(file.size) : 'Directory'}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default FileBrowserModal;
