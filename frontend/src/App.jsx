import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useParams } from 'react-router-dom';
import axios from 'axios';
import ReactFlow from 'react-flow-renderer';
import { Activity, Play, CheckCircle, XCircle, Clock, Terminal, Bug } from 'lucide-react';

const API_BASE = "http://localhost:8000";

const Dashboard = () => {
  const [runs, setRuns] = useState([]);

  useEffect(() => {
    axios.get(`${API_BASE}/runs`).then(res => setRuns(res.data));
  }, []);

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-slate-800">bioctl Dashboard</h1>
        <div className="flex gap-2">
          <span className="bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-sm font-medium">
            {runs.length} Runs Total
          </span>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-6 py-4 text-sm font-semibold text-slate-600">Run ID</th>
              <th className="px-6 py-4 text-sm font-semibold text-slate-600">Config</th>
              <th className="px-6 py-4 text-sm font-semibold text-slate-600">Status</th>
              <th className="px-6 py-4 text-sm font-semibold text-slate-600">Started</th>
              <th className="px-6 py-4 text-sm font-semibold text-slate-600">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {runs.map(run => (
              <tr key={run.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-6 py-4 font-mono text-xs text-slate-500">{run.id.slice(0, 8)}...</td>
                <td className="px-6 py-4 text-sm text-slate-700">{run.pipeline_config}</td>
                <td className="px-6 py-4">
                  {run.status === 'success' ? (
                    <span className="flex items-center gap-1 text-emerald-600 text-sm font-medium">
                      <CheckCircle size={16} /> Success
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-rose-600 text-sm font-medium">
                      <XCircle size={16} /> Failed
                    </span>
                  )}
                </td>
                <td className="px-6 py-4 text-sm text-slate-500">
                  {new Date(run.start_time * 1000).toLocaleString()}
                </td>
                <td className="px-6 py-4">
                  <Link to={`/run/${run.id}`} className="text-blue-600 hover:text-blue-800 text-sm font-semibold">
                    Inspect
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const RunDetail = () => {
  const { runId } = useParams();
  const [run, setRun] = useState(null);
  const [dag, setDag] = useState(null);
  const [debug, setDebug] = useState([]);
  const [selectedStep, setSelectedStep] = useState(null);

  useEffect(() => {
    axios.get(`${API_BASE}/runs/${runId}`).then(res => setRun(res.data));
    axios.get(`${API_BASE}/runs/${runId}/dag`).then(res => setDag(res.data));
    axios.get(`${API_BASE}/runs/${runId}/debug`).then(res => setDebug(res.data));
  }, [runId]);

  if (!run || !dag) return <div className="p-8">Loading analysis...</div>;

  const nodes = dag.nodes.map(node => ({
    ...node,
    style: { 
      background: node.status === 'success' ? '#dcfce7' : node.status === 'failed' ? '#fee2e2' : '#fef9c3',
      borderColor: node.status === 'success' ? '#10b981' : node.status === 'failed' ? '#ef4444' : '#eab308',
      borderRadius: '8px',
      padding: '10px',
      width: 150,
      textAlign: 'center',
      fontSize: '12px',
      fontWeight: 'bold'
    }
  }));

  const onNodeClick = (event, node) => {
    const step = run.steps.find(s => s.id === node.id);
    setSelectedStep(step);
  };

  return (
    <div className="flex flex-col h-screen bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-8 py-4 flex justify-between items-center">
        <div className="flex items-center gap-4">
          <Link to="/" className="text-slate-400 hover:text-slate-600">← Back</Link>
          <h1 className="text-xl font-bold flex items-center gap-2">
            Run: <span className="font-mono text-slate-500">{run.id.slice(0, 8)}</span>
          </h1>
          <span className={`px-2 py-0.5 rounded text-xs font-bold uppercase ${run.status === 'success' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
            {run.status}
          </span>
        </div>
        <div className="flex gap-4 text-sm text-slate-500">
           <span className="flex items-center gap-1"><Clock size={14}/> {Math.round(run.end_time - run.start_time)}s</span>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* DAG Column */}
        <div className="flex-[2] border-r border-slate-200 relative bg-white">
          <div className="absolute top-4 left-4 z-10 bg-white/80 p-2 rounded border border-slate-200 text-xs font-bold text-slate-500">
            PIPELINE_DAG_VIEW
          </div>
          <ReactFlow 
            nodes={nodes} 
            edges={dag.edges} 
            onNodeClick={onNodeClick}
            fitView
          />
        </div>

        {/* Info Column */}
        <div className="flex-1 flex flex-col bg-slate-50 overflow-y-auto">
          {/* Debug Panel */}
          {debug.length > 0 && (
            <div className="p-6 border-b border-slate-200 bg-rose-50">
              <h2 className="flex items-center gap-2 text-rose-800 font-bold mb-4 uppercase text-sm tracking-wider">
                <Bug size={16}/> Intelligence_Analyzer
              </h2>
              {debug.map((issue, i) => (
                <div key={i} className="bg-white p-4 rounded-lg border border-rose-200 shadow-sm mb-2">
                  <div className="text-rose-600 font-bold text-xs mb-1">{issue.error_type}</div>
                  <div className="text-slate-700 text-sm font-semibold mb-2">{issue.cause}</div>
                  <div className="bg-emerald-50 text-emerald-700 p-2 rounded text-xs border border-emerald-100">
                    <span className="font-bold">SUGGESTION:</span> {issue.fix}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Step Inspector */}
          <div className="p-6">
            <h2 className="flex items-center gap-2 text-slate-600 font-bold mb-4 uppercase text-sm tracking-wider">
              <Terminal size={16}/> Step_Inspector
            </h2>
            {selectedStep ? (
              <div className="space-y-4">
                <div className="bg-white p-4 rounded-lg border border-slate-200">
                  <div className="text-xs text-slate-400 mb-1 uppercase tracking-tighter">Command</div>
                  <div className="font-mono text-xs bg-slate-900 text-slate-300 p-3 rounded">
                    {selectedStep.command}
                  </div>
                </div>
                <div className="bg-white p-4 rounded-lg border border-slate-200 flex-1">
                  <div className="text-xs text-slate-400 mb-1 uppercase tracking-tighter">Logs</div>
                  <pre className="font-mono text-[10px] bg-slate-100 p-3 rounded h-64 overflow-y-auto text-slate-700">
                    {selectedStep.logs}
                  </pre>
                </div>
              </div>
            ) : (
              <div className="text-center py-20 text-slate-400 text-sm">
                Select a node in the DAG to inspect details
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const App = () => {
  return (
    <Router>
      <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/run/:runId" element={<RunDetail />} />
        </Routes>
      </div>
    </Router>
  );
};

export default App;
