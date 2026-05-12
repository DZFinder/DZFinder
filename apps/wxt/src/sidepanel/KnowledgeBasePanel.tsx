import React, { useState, useEffect, useRef, useCallback } from 'react';
import { RefreshCw, ChevronRight, ChevronDown, Folder, FolderOpen, Zap, Square } from 'lucide-react';

interface KBNode {
  name: string;
  relativePath: string;
  children: KBNode[];
  totalFiles: number;
  processedFiles: number;
  status: 'idle' | 'processing' | 'completed' | 'error';
  lastSync?: string;
}

interface ProcessingState {
  status: 'idle' | 'processing' | 'completed' | 'error';
  progress: number;
  totalFiles: number;
  processedFiles: number;
  currentItem?: string;
}

interface IndexerState {
  status: 'idle' | 'running' | 'completed' | 'error';
  pid?: number;
  lastRun?: string;
  lastOutput: string[];
}

// --- Helpers ------------------------------------------------------------
function formatRelativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

// â”€â”€â”€ Recursive tree node â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const TreeNode: React.FC<{
  node: KBNode;
  processingStates: Record<string, ProcessingState>;
  onProcess: (relativePath: string) => void;
  depth: number;
}> = ({ node, processingStates, onProcess, depth }) => {
  const [expanded, setExpanded] = useState(depth === 0);
  // Live state from SSE overrides static tree data
  const liveState = processingStates[node.relativePath];
  const status = liveState?.status ?? node.status;
  const totalFiles = liveState?.totalFiles ?? node.totalFiles;
  const processedFiles = liveState?.processedFiles ?? node.processedFiles;
  const isProcessing = status === 'processing';
  const hasChildren = node.children.length > 0;
  const hasUnprocessed = totalFiles > 0 && processedFiles < totalFiles;

  // derived colours
  const fileCountColor =
    isProcessing     ? 'text-indigo-500' :
    hasUnprocessed   ? 'text-amber-500' :
    totalFiles === 0 ? 'text-gray-300' :
                       'text-green-500';

  return (
    <div>
      {/* Row */}
      <div
        className="flex items-center gap-1 py-1.5 rounded-lg hover:bg-gray-100 group cursor-pointer"
        style={{ paddingLeft: `${8 + depth * 16}px`, paddingRight: '6px' }}
        onClick={() => hasChildren && setExpanded(e => !e)}
      >
        {/* Chevron */}
        <span className="w-4 h-4 flex items-center justify-center text-gray-400 shrink-0">
          {hasChildren
            ? expanded
              ? <ChevronDown className="w-3.5 h-3.5" />
              : <ChevronRight className="w-3.5 h-3.5" />
            : null}
        </span>

        {/* Folder icon */}
        {expanded && hasChildren
          ? <FolderOpen className="w-4 h-4 text-indigo-400 shrink-0" />
          : <Folder className="w-4 h-4 text-gray-400 shrink-0" />}

        {/* Name + meta */}
        <span className="flex-1 min-w-0">
          <span className="block text-sm text-gray-800 truncate select-none">{node.name}</span>
          <span className="flex items-center gap-1.5">
            {/* file count */}
            {totalFiles > 0 && (
              <span className={`text-xs font-medium ${fileCountColor}`}>
                {isProcessing
                  ? `${processedFiles}/${totalFiles}`
                  : processedFiles === totalFiles
                    ? `${totalFiles} files ✓`
                    : `${processedFiles}/${totalFiles} files`}
              </span>
            )}
            {/* last sync */}
            {node.lastSync && !isProcessing && (
              <span className="text-xs text-gray-400">
                · synced {formatRelativeTime(node.lastSync)}
              </span>
            )}
            {/* unprocessed warning */}
            {hasUnprocessed && !isProcessing && (
              <span className="text-xs text-amber-500">· needs refresh</span>
            )}
          </span>
        </span>

        {/* % badge while processing */}
        {isProcessing && (
          <span className="text-xs px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-600 shrink-0">
            {liveState?.progress !== undefined ? `${Math.round(liveState.progress)}%` : '…'}
          </span>
        )}

        {/* Refresh button */}
        <button
          onClick={e => { e.stopPropagation(); onProcess(node.relativePath); }}
          disabled={isProcessing}
          className={`p-1 rounded-full transition-opacity shrink-0 ${
            isProcessing
              ? 'text-gray-300 opacity-100'
              : hasUnprocessed
                ? 'text-amber-500 opacity-100 hover:bg-amber-50'
                : 'text-indigo-500 opacity-0 group-hover:opacity-100 hover:bg-indigo-100'
          }`}
          title={isProcessing ? 'Processing…' : 'Process / refresh this topic'}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Progress bar */}
      {isProcessing && totalFiles > 0 && (
        <div style={{ paddingLeft: `${8 + depth * 16 + 26}px`, paddingRight: '8px' }} className="mb-1">
          <div className="w-full bg-gray-200 rounded-full h-1 overflow-hidden">
            <div
              className="h-1 bg-indigo-500 rounded-full transition-all duration-300"
              style={{ width: `${Math.round((processedFiles / totalFiles) * 100)}%` }}
            />
          </div>
          {liveState?.currentItem && (
            <p className="text-xs text-gray-400 truncate mt-0.5">{liveState.currentItem}</p>
          )}
        </div>
      )}

      {/* Children */}
      {expanded && hasChildren && node.children.map(child => (
        <TreeNode
          key={child.relativePath}
          node={child}
          processingStates={processingStates}
          onProcess={onProcess}
          depth={depth + 1}
        />
      ))}
    </div>
  );
};

// â”€â”€â”€ Main panel â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export const KnowledgeBasePanel: React.FC = () => {
  const [tree, setTree] = useState<KBNode[]>([]);
  const [processingStates, setProcessingStates] = useState<Record<string, ProcessingState>>({});
  const [indexer, setIndexer] = useState<IndexerState>({ status: 'idle', lastOutput: [] });
  const [showIndexer, setShowIndexer] = useState(false);
  const logEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchTree();

    fetch('http://localhost:3001/api/knowledge-base/index/status')
      .then(r => r.json())
      .then(d => setIndexer(d))
      .catch(() => {});

    const es = new EventSource('http://localhost:3001/api/knowledge-base/progress');
    es.onmessage = event => {
      const data = JSON.parse(event.data);
      if (data.type === 'indexer') {
        setIndexer(data);
      } else if (data.folderName) {
        setProcessingStates(prev => ({ ...prev, [data.folderName]: data }));
      }
    };
    return () => es.close();
  }, []);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [indexer.lastOutput]);

  const fetchTree = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/knowledge-base/tree');
      const data = await res.json();
      setTree(data.tree || []);
    } catch (e) {
      console.error('Failed to fetch tree', e);
    }
  };

  const handleProcess = useCallback(async (relativePath: string) => {
    try {
      await fetch('http://localhost:3001/api/knowledge-base/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ relativePath }),
      });
    } catch (e) {
      console.error('Failed to start processing', e);
    }
  }, []);

  const isIndexing = indexer.status === 'running';

  return (
    <div className="flex flex-col h-full bg-gray-50 overflow-hidden">

      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5 bg-white border-b border-gray-100 shrink-0">
        <div className="flex items-center gap-2 text-gray-800">
          <Folder className="w-4 h-4 text-indigo-600" />
          <span className="font-semibold text-sm">Knowledge Base</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={fetchTree}
            className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition"
            title="Refresh folder list"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setShowIndexer(v => !v)}
            className={`p-1.5 rounded-md transition ${
              isIndexing || showIndexer
                ? 'text-indigo-600 bg-indigo-50'
                : 'text-gray-400 hover:text-indigo-600 hover:bg-indigo-50'
            }`}
            title="Vector indexer (CocoIndex)"
          >
            <Zap className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Vector indexer â€” collapsed by default */}
      {showIndexer && (
        <div className="bg-white border-b border-gray-100 px-3 py-2 shrink-0">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Vector Indexer</span>
            <div className="flex items-center gap-1.5">
              <span className={`text-xs ${
                isIndexing              ? 'text-indigo-500' :
                indexer.status === 'completed' ? 'text-green-500' :
                indexer.status === 'error'     ? 'text-red-500' : 'text-gray-400'
              }`}>
                {indexer.status}
              </span>
              {isIndexing ? (
                <button
                  onClick={() => fetch('http://localhost:3001/api/knowledge-base/index/stop', { method: 'POST' })}
                  className="flex items-center gap-1 px-2 py-0.5 text-xs text-red-600 bg-red-50 rounded hover:bg-red-100"
                >
                  <Square className="w-2.5 h-2.5" /> Stop
                </button>
              ) : (
                <button
                  onClick={() => fetch('http://localhost:3001/api/knowledge-base/index/start', { method: 'POST' })}
                  className="flex items-center gap-1 px-2 py-0.5 text-xs text-white bg-indigo-600 rounded hover:bg-indigo-700"
                >
                  <Zap className="w-2.5 h-2.5" /> Run
                </button>
              )}
            </div>
          </div>
          {indexer.lastOutput.length > 0 && (
            <div className="bg-gray-900 rounded p-1.5 max-h-24 overflow-y-auto font-mono text-xs text-gray-300">
              {indexer.lastOutput.map((line, i) => (
                <div key={i} className={line.startsWith('[err]') ? 'text-red-400' : ''}>{line}</div>
              ))}
              <div ref={logEndRef} />
            </div>
          )}
        </div>
      )}

      {/* Tree */}
      <div className="flex-1 overflow-y-auto py-1 px-1">
        {tree.length === 0 ? (
          <div className="text-center text-gray-400 text-sm py-12">No topics found.</div>
        ) : (
          tree.map(node => (
            <TreeNode
              key={node.relativePath}
              node={node}
              processingStates={processingStates}
              onProcess={handleProcess}
              depth={0}
            />
          ))
        )}
      </div>
    </div>
  );
};
