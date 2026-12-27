'use client'

import { useState, useEffect, useRef } from 'react'
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { ScrollArea } from "@/components/ui/scroll-area"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { parseJSONL, stringifyJSONL, extractSubject } from '../utils/jsonl'
import { MetadataPanel } from './metadata-panel'
import { UnrecognizedFormat } from './unrecognized-format'
import { v4 as uuidv4 } from 'uuid'
import { MessageSquare, Download, Upload, Save, ChevronRight, Bot, User, Settings, AlertTriangle, Home, Trash2, Plus, Settings2, ThumbsUp, ThumbsDown, FileDown, Brain, Wrench } from 'lucide-react'
import { motion, AnimatePresence, Reorder, useDragControls } from 'framer-motion'
import { DragHandleDots2Icon } from '@radix-ui/react-icons'

export function EditorContent() {
  const [jsonlData, setJsonlData] = useState<any[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [dirtyFields, setDirtyFields] = useState<{[key: string]: boolean}>({});
  const [showSaveButton, setShowSaveButton] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [nextSelectedIndex, setNextSelectedIndex] = useState<number | null>(null);
  const [leftBarWidth, setLeftBarWidth] = useState(400);
  const leftBarRef = useRef<HTMLDivElement>(null);
  const resizeRef = useRef<HTMLDivElement>(null);
  const [isUnrecognizedFormat, setIsUnrecognizedFormat] = useState(false);
  const [showSystemDialog, setShowSystemDialog] = useState(false);
  const [showMetaPanel, setShowMetaPanel] = useState(true);
  const [openThink, setOpenThink] = useState<{[key: string]: boolean}>({});
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [systemMessage, setSystemMessage] = useState('');
  const [preferences, setPreferences] = useState<{[key: number]: 'chosen' | 'rejected'}>({});
  const [showDPOWarning, setShowDPOWarning] = useState(false);

  // SynCon: editable turn-role names (used by add/insert/template buttons)
  const [roleA, setRoleA] = useState('user');
  const [roleB, setRoleB] = useState('assistant');
  
  // Reviewer local storage (not cookies)
  const [reviewer, setReviewer] = useState('');
  useEffect(() => {
    const saved = localStorage.getItem('constitutionReviewer')
    saved? setReviewer(saved) : setReviewer('')
  }, [])
  const changeReviewer = (name: string) => {
    setReviewer(name)
    if (name.trim()) localStorage.setItem('constitutionReviewer', name.trim())
    else localStorage.removeItem('constitutionReviewer')
  }

  // Stylize Roles
  const roleStyle = (role: string) => {
    if (role === 'system') return { bg: 'rgba(59, 130, 246, 0.1)', text: 'text-blue-400', Icon: Settings, thinking: false };
    if (role === 'tool') return { bg: 'rgba(213, 30, 30, 0.1)', text: 'text-red-400', Icon: Wrench, thinking: false}
    if (role === roleB) return { bg: 'rgba(197, 34, 181, 0.1)', text: 'text-pink-400', Icon: Bot, thinking: true };
    if (role === roleA) return { bg: 'rgba(42, 189, 10, 0.1)', text: 'text-green-400', Icon: User, thinking: false };
    return { bg: 'rgba(245, 158, 11, 0.1)', text: 'text-amber-400', Icon: MessageSquare, thinking: true };
  };
  const indexContent = selectedIndex !== null && jsonlData[selectedIndex] ? jsonlData[selectedIndex]: null;
  const [formRevision, setFormRevision] = useState(0);

  const applyMetadata = (formData: any) => {
    if (selectedIndex === null) return;
    const review = { ...(formData.review || jsonlData[selectedIndex].review || {}) };
    
    // Only approve if a reviewer has been set
    if (reviewer.trim()){
      review.human_review_completed_by = reviewer.trim();
      const newData = [...jsonlData];
      const row = newData[selectedIndex];
      // the form is NOT authoritative for conversation-owned fields —
      // formData is a panel-mount-time snapshot and its hidden widgets
      // carry stale copies. These keys always come from the live row:
      newData[selectedIndex] = {
        ...row, ...formData, review,
        messages: row.messages,
        tools_required: row.tools_required,
        generation_data: row.generation_data,
        // provenance/flip state lives on the row (set by handleSave);
        // the panel only displays it
        author: { ...(formData.author || {}), provenance: row.author?.provenance },
      };
      if (row.author?.context !== undefined)
        newData[selectedIndex].author.context = row.author.context;
      setJsonlData(newData);
      // Apply commits immediately: backup written here, no pending-save state
      const dataWithPreferences = newData.map((item, index) => ({
        ...item, preference: preferences[index] || null
      }));
      localStorage.setItem('jsonlEditorBackup', stringifyJSONL(dataWithPreferences));
      setFormRevision((prev) => prev + 1)

    } else {
      // Belt and suspenders. Apply should be disabled.
      alert("Please enter you reviewer name before approving/")
    }
  };


  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (Object.keys(dirtyFields).length > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [dirtyFields]);

  useEffect(() => {
    const leftBar = leftBarRef.current;
    const resizeHandle = resizeRef.current;
    if (!leftBar || !resizeHandle) return;

    let startX: number;
    let startWidth: number;

    const onMouseMove = (e: MouseEvent) => {
      const newWidth = startWidth + e.clientX - startX;
      setLeftBarWidth(Math.max(400, Math.min(newWidth, 480))); // Changed from 200/400 to 280/480
    };

    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };

    const onMouseDown = (e: MouseEvent) => {
      startX = e.clientX;
      startWidth = leftBar.offsetWidth;
      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
    };

    resizeHandle.addEventListener('mousedown', onMouseDown);

    return () => {
      resizeHandle.removeEventListener('mousedown', onMouseDown);
    };
  }, []);

  // Update handleFileUpload to preserve preferences
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        try {
          const { data, errors } = parseJSONL(content);
          const hasValidFormat = data.some(item => Array.isArray(item.messages));
          
          if (hasValidFormat) {
            setJsonlData(data);
            setParseErrors(errors);
            // Load preferences and mark them as dirty
            const newPreferences: {[key: number]: 'chosen' | 'rejected'} = {};
            const newDirtyFields: {[key: string]: boolean} = {};
            data.forEach((item, index) => {
              if (item.preference === 'chosen' || item.preference === 'rejected') {
                newPreferences[index] = item.preference;
                newDirtyFields[`pref_${index}`] = true;
              }
            });
            setPreferences(newPreferences);
            setDirtyFields(newDirtyFields);
            setShowSaveButton(Object.keys(newPreferences).length > 0);
            setIsUnrecognizedFormat(false);
            if (data.length > 0 && errors.length === 0) {
              setSelectedIndex(0);
            } else {
              setSelectedIndex(null);
            }
          } else {
            // Handle unrecognized format (rendered in the main shell now)
            setIsUnrecognizedFormat(true);
            setJsonlData([]);
            setSelectedIndex(null);
          }
        } catch (error: any) {
          setParseErrors([`Failed to parse file: ${error.message || 'Unknown error'}`]);
          setJsonlData([]);
          setSelectedIndex(null);
        }
      };
      reader.readAsText(file);
    }
  };

  const handleThinkChange = (messageId: string, think: string) => {
    const newData = jsonlData.map(item => ({
      ...item,
      messages: item.messages.map((msg: any) => 
        msg.id === messageId ? { ...msg, think } : msg
      )
    }));
    setJsonlData(newData);
    setDirtyFields(prev => ({
      ...prev,
      [messageId]: true
    }));
    setShowSaveButton(true);
  };

  const handleInputChange = (messageId: string, content: string) => {
    const newData = jsonlData.map(item => ({
      ...item,
      messages: item.messages.map((msg: any) => 
        msg.id === messageId ? { ...msg, content } : msg
      )
    }));
    setJsonlData(newData);
    setDirtyFields(prev => ({
      ...prev,
      [messageId]: true
    }));
    setShowSaveButton(true);
  };

  // Update handleSave to include preferences
  const handleSave = () => {
    // Editing the conversation itself makes the human a generator:
    // flip provenance to blend and add the reviewer to provenance_detail
    const conversationEdited = Object.keys(dirtyFields).some(
      (k) => !/^row-\d+-metadata$/.test(k));
    if (reviewer.trim() && conversationEdited && selectedIndex !== null) {
      const newData = [...jsonlData];
      const row = newData[selectedIndex];
      const author = { ...(row.author || {}) };
      if (author.provenance !== 'human') {
        author.provenance = 'blend'; // New conversations handled through newHumanAuthor() factory
      }
        const entry = { name: reviewer.trim(), notes: 'human edit' };
        const pd = author.provenance_detail;
        if (Array.isArray(pd)) {
          // handle old-style array provenance details
          const names = pd.map((e: any) => (typeof e === 'string' ? e : e.name));
          if (!names.includes(entry.name)) author.provenance_detail = [...pd, entry];
        } 
        else {
          // handle new-style dict provenance details
          const model = [...(pd?.model || [])];
          const names = model.map((e: any) => (typeof e === 'string' ? e : e.name));
          if (!names.includes(entry.name)) model.push(entry);
          author.provenance_detail = { ...(pd || {}), model,
                                       operator: [...(pd?.operator || [])] };
        }
        newData[selectedIndex] = { ...row, author };
        setJsonlData(newData);

    }
    // Create a backup of the current state including preferences
    const dataWithPreferences = jsonlData.map((item, index) => ({
      ...item,
      preference: preferences[index] || null
    }));
    
    const jsonlString = stringifyJSONL(dataWithPreferences);
    localStorage.setItem('jsonlEditorBackup', jsonlString);
    
    setDirtyFields({});
    setShowSaveButton(false);
    // refresh the metadata panel draft: the save may have changed
    // provenance/provenance_detail outside the form's knowledge
    setFormRevision((prev) => prev + 1);
  };

  const handleDownload = () => {
    const jsonlString = stringifyJSONL(jsonlData);
    const blob = new Blob([jsonlString], { type: 'application/jsonl' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'edited_finetune.jsonl';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const performDPOExport = () => {
    // Get counts for filename
    const chosenCount = Object.values(preferences).filter(p => p === 'chosen').length;
    const rejectedCount = Object.values(preferences).filter(p => p === 'rejected').length;
    const timestamp = new Date().toISOString().split('T')[0];
    const baseFilename = `dpo_export_${chosenCount}chosen_${rejectedCount}rejected_${timestamp}`;

    // Prepare JSONL data
    const jsonlData1 = jsonlData.map((item, index) => ({
      ...item,
      preference: preferences[index] || null
    }));
    const jsonlString = stringifyJSONL(jsonlData1);

    // Helper function to escape CSV values
    const escapeCSV = (str: string) => {
      if (!str) return '';
      const escaped = str.replace(/"/g, '""');
      return /[,"\n]/.test(str) ? `"${escaped}"` : str;
    };

    // Prepare CSV data with proper escaping
    const chosen = jsonlData.filter((_, i) => preferences[i] === 'chosen');
    const rejected = jsonlData.filter((_, i) => preferences[i] === 'rejected');
    const maxLength = Math.max(chosen.length, rejected.length);
    
    let csvContent = "chosen,rejected\n";
    for (let i = 0; i < maxLength; i++) {
      const chosenContent = chosen[i] ? escapeCSV(JSON.stringify(chosen[i])) : '';
      const rejectedContent = rejected[i] ? escapeCSV(JSON.stringify(rejected[i])) : '';
      csvContent += `${chosenContent},${rejectedContent}\n`;
    }

    // Download JSONL file
    const jsonlBlob = new Blob([jsonlString], { type: 'application/jsonl' });
    const jsonlUrl = URL.createObjectURL(jsonlBlob);
    const jsonlLink = document.createElement('a');
    jsonlLink.href = jsonlUrl;
    jsonlLink.download = `${baseFilename}.jsonl`;
    document.body.appendChild(jsonlLink);
    jsonlLink.click();
    document.body.removeChild(jsonlLink);
    URL.revokeObjectURL(jsonlUrl);

    // Download CSV file
    const csvBlob = new Blob([csvContent], { type: 'text/csv' });
    const csvUrl = URL.createObjectURL(csvBlob);
    const csvLink = document.createElement('a');
    csvLink.href = csvUrl;
    csvLink.download = `${baseFilename}.csv`;
    document.body.appendChild(csvLink);
    csvLink.click();
    document.body.removeChild(csvLink);
    URL.revokeObjectURL(csvUrl);
  };

  const handleDPOExport = () => {
    const chosen = jsonlData.filter((_, i) => preferences[i] === 'chosen');
    const rejected = jsonlData.filter((_, i) => preferences[i] === 'rejected');
    
    if (chosen.length === 0 || rejected.length === 0) {
      setShowDPOWarning(true);
      return;
    }
    
    performDPOExport();
  };

  const handleSubjectClick = (index: number) => {
    if (Object.keys(dirtyFields).length > 0) {
      setShowConfirmDialog(true);
      setNextSelectedIndex(index);
    } else {
      setSelectedIndex(index);
    }
  };

  const handleConfirmNavigation = () => {
    if (nextSelectedIndex === null) {
      setJsonlData([]);
      setPreferences({}); // Clear preferences when confirming navigation to home
      localStorage.removeItem('jsonlEditorBackup');
    }
    setSelectedIndex(nextSelectedIndex);
    setDirtyFields({});
    setShowSaveButton(false);
    setShowConfirmDialog(false);
  };

  const handleCancelNavigation = () => {
    setShowConfirmDialog(false);
  };

  // Update handleHomeClick to also clear preferences
  const handleHomeClick = () => {
    if (Object.keys(dirtyFields).length > 0) {
      setShowConfirmDialog(true);
      setNextSelectedIndex(null);
    } else {
      setJsonlData([]);
      setSelectedIndex(null);
      setDirtyFields({});
      setShowSaveButton(false);
      setPreferences({}); // Clear preferences when clearing the editor
      localStorage.removeItem('jsonlEditorBackup'); // Clear backup as well
    }
  };

  const handleSystemMessageEdit = (index: number) => {
    const conversation = jsonlData[index];
    const sysMsg = conversation.messages.find((m: any) => m.role === 'system')?.content || '';
    setSystemMessage(sysMsg);
    setEditingIndex(index);
    setShowSystemDialog(true);
  };

  const handleSystemMessageSave = () => {
    if (editingIndex === null) return;
    
    const newData = [...jsonlData];
    const conversation = newData[editingIndex];
    const systemIndex = conversation.messages.findIndex((m: any) => m.role === 'system');
    
    if (systemIndex >= 0) {
      // Update existing system message
      conversation.messages[systemIndex].content = systemMessage;
    } else {
      // Add new system message at the start
      conversation.messages.unshift({
        id: uuidv4(),
        role: 'system',
        content: systemMessage
      });
    }
    
    setJsonlData(newData);
    setShowSystemDialog(false);
    setEditingIndex(null);
    setShowSaveButton(true);
  };

  // every from-scratch row is human-authored: one factory, both paths
  const newHumanAuthor = () => ({
    provenance: 'human',
    provenance_detail: {
      model: [{ name: reviewer.trim() || 'human' }],
      operator: [],
    },
    license: 'CC-BY-NC-ND 4.0',
  });

  const handleAddConversation = () => {
    const newConversation = {
      author: newHumanAuthor(),
      messages: [
        {
          id: uuidv4(),
          role: roleA,
          content: 'Start a new conversation...'  // Changed from 'New conversation' to be more descriptive
        },
        {
          id: uuidv4(),
          role: roleB,
          content: 'Hello! How can I help you today?'  // Add an initial assistant response
        }
      ]
    };
    
    const newData = [...jsonlData, newConversation];
    setJsonlData(newData);
    setSelectedIndex(newData.length - 1);
    setDirtyFields(prev => ({
      ...prev, 
      [newConversation.messages[0].id]: true,
      [newConversation.messages[1].id]: true
    }));
    setShowSaveButton(true);
  };


  // Add auto-recovery on component mount
  useEffect(() => {
    const backup = localStorage.getItem('jsonlEditorBackup');
    if (backup && jsonlData.length === 0) {
      try {
        const { data, errors } = parseJSONL(backup);
        if (data.length > 0) {
          setJsonlData(data);
          // Restore preferences and mark them as dirty
          const newPreferences: {[key: number]: 'chosen' | 'rejected'} = {};
          const newDirtyFields: {[key: string]: boolean} = {};
          data.forEach((item, index) => {
            if (item.preference === 'chosen' || item.preference === 'rejected') {
              newPreferences[index] = item.preference;
              newDirtyFields[`pref_${index}`] = true;
            }
          });
          setPreferences(newPreferences);
          setDirtyFields(newDirtyFields);
          setShowSaveButton(Object.keys(newPreferences).length > 0);
          setParseErrors(errors);
          setSelectedIndex(0);
        }
      } catch (error) {
        console.error('Failed to recover backup:', error);
      }
    }
  }, []);

  return (
    <div className="w-full mx-auto">
      <div className="flex flex-1 h-screen overflow-hidden bg-[#111111]">
        {/* Left sidebar */}
        {jsonlData.length > 0 && (
          <motion.div 
            ref={leftBarRef} 
            initial={{ x: -360 }}  // Changed from -320 to -360
            animate={{ x: 0 }}
            transition={{ type: "spring", damping: 20 }}
            className="border-r border-white/10 bg-[#1a1a1a] overflow-hidden relative"
            style={{ width: leftBarWidth }}
          >
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-primary" />
                <h2 className="text-lg font-semibold text-white/90">Conversations</h2>
              </div>
              <div className="flex items-center">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleAddConversation}
                  className="w-8 h-8 text-white/70 hover:text-white hover:bg-white/5 rounded-r-none border-r border-white/10"
                  title="New Conversation"
                >
                  <Plus className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleHomeClick}
                  className="w-8 h-8 text-white/70 hover:text-white hover:bg-white/5 rounded-none border-r border-white/10"
                  title="Clear Editor"
                >
                  <Home className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleDownload}
                  className="w-8 h-8 text-white/70 hover:text-white hover:bg-white/5 rounded-none border-r border-white/10"
                  title="Download JSONL"
                >
                  <Download className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleDPOExport}
                  className="w-8 h-8 text-white/70 hover:text-white hover:bg-white/5 rounded-l-none"
                  title="Export DPO Dataset"
                >
                  <FileDown className="w-4 h-4" />
                </Button>
              </div>
            </div>
            <div className="px-4 py-2 border-b border-white/10 items-center gap-2 text-xs">
              <div className='flex display-block items-center pb-2'>
                <span className="text-white/50 whitespace-nowrap items-center pr-2">Reviewer: </span>
                <Input value={reviewer} onChange={(e) => changeReviewer(e.target.value)}
                className={`h-6 w-24 
                           text-xs 
                           ${!reviewer? 
                            "bg-red-900 border-red-500" : // No reviewer: red box
                            "bg-white/5 border-white/20"  // reviewer: normal box
                            } 
                           `}
                aria-label="reviewer name" />
              </div>
              <div className='flex display-block items-center'>
                <span className="text-white/50 whitespace-nowrap pr-1">Turn roles:</span>
                <Input value={roleA} onChange={(e) => setRoleA(e.target.value)}
                className="h-6 w-24 text-xs bg-white/5 border-white/20" aria-label="primary role name" />
                <span className="text-white/30 pr-2 pl-1">/</span>
                <Input value={roleB} onChange={(e) => setRoleB(e.target.value)}
                className="h-6 w-24 text-xs bg-white/5 border-white/20" aria-label="secondary role name" />
              </div>
            </div>            
            <ScrollArea className="h-full">
              <div className="p-2">
                {jsonlData.map((item, index) => (
                  <div
                    key={index}
                    className="mb-1"
                  >
                    <div className="flex items-center gap-1">
                      <Button
                        variant={selectedIndex === index ? "secondary" : "ghost"}
                        className={`flex-1 justify-start p-3 h-auto text-left transition-all group ${
                          selectedIndex === index 
                            ? 'bg-primary/20 text-primary border border-primary/20' 
                            : 'text-white/70 hover:bg-white/5 hover:text-white'
                        }`}
                        onClick={() => handleSubjectClick(index)}
                      >
                        <div className="w-full flex items-center gap-2">
                          <ChevronRight className={`w-4 h-4 flex-none transition-transform ${
                            selectedIndex === index ? 'rotate-90 text-primary' : 'text-white/70 group-hover:text-white group-hover:translate-x-1'
                          }`} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-sm font-medium" style={{ maxWidth: `${leftBarWidth - 200}px` }}>
                                {extractSubject(item)}
                              </p>
                              <div className="flex gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPreferences(prev => {
                                      const next = { ...prev };
                                      if (next[index] === 'chosen') delete next[index];
                                      else next[index] = 'chosen';
                                      return next;
                                    });
                                    // Mark as dirty and show save button when preference changes
                                    setDirtyFields(prev => ({...prev, [`pref_${index}`]: true}));
                                    setShowSaveButton(true);
                                  }}
                                  className={`h-6 w-6 transition-colors ${
                                    preferences[index] === 'chosen' 
                                      ? 'text-green-500 hover:text-green-400 bg-green-500/10' 
                                      : 'text-white/20 hover:text-white/40 hover:bg-white/5'
                                  }`}
                                  title={preferences[index] === 'chosen' ? 'Unmark as Chosen' : 'Mark as Chosen'}
                                >
                                  <ThumbsUp className="h-3 w-3" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPreferences(prev => {
                                      const next = { ...prev };
                                      if (next[index] === 'rejected') delete next[index];
                                      else next[index] = 'rejected';
                                      return next;
                                    });
                                    // Mark as dirty and show save button when preference changes
                                    setDirtyFields(prev => ({...prev, [`pref_${index}`]: true}));
                                    setShowSaveButton(true);
                                  }}
                                  className={`h-6 w-6 transition-colors ${
                                    preferences[index] === 'rejected' 
                                      ? 'text-red-500 hover:text-red-400 bg-red-500/10' 
                                      : 'text-white/20 hover:text-white/40 hover:bg-white/5'
                                  }`}
                                  title={preferences[index] === 'rejected' ? 'Unmark as Rejected' : 'Mark as Rejected'}
                                >
                                  <ThumbsDown className="h-3 w-3" />
                                </Button>
                              </div>
                            </div>
                            <p className="text-xs text-white/50 truncate">
                              {(() => {
                                const counts: Record<string, number> = item.messages.reduce(
                                  (acc: Record<string, number>, m: any) => { acc[m.role] = (acc[m.role] || 0) + 1; return acc; }, {});
                                return Object.entries(counts).map(([r, n]) => `${n} ${r}`).join(' / ');
                              })()}
                              {item.messages.some((m: any) => m.role === 'system') && ' + system'}
                              {preferences[index] && ` • ${preferences[index]}`}
                            </p>
                          </div>
                        </div>
                      </Button>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSystemMessageEdit(index);
                          }}
                          className="h-8 w-8 text-white/40 hover:text-primary hover:bg-primary/10"  
                          title="Edit System Message"
                        >
                          <Settings2 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={(e) => {
                            e.stopPropagation();
                            const newData = [...jsonlData];
                            newData.splice(index, 1);
                            setJsonlData(newData);
                            // Update preferences when deleting a conversation
                            const newPreferences = { ...preferences };
                            delete newPreferences[index];
                            // Shift all preference indices down
                            Object.keys(newPreferences).forEach((key) => {
                              const numKey = parseInt(key);
                              if (numKey > index) {
                                newPreferences[numKey - 1] = newPreferences[numKey];
                                delete newPreferences[numKey];
                              }
                            });
                            setPreferences(newPreferences);
                            if (selectedIndex === index) {
                              setSelectedIndex(null);
                            } else if (selectedIndex && selectedIndex > index) {
                              setSelectedIndex(selectedIndex - 1);
                            }
                          }}
                          className="h-8 w-8 text-white/40 hover:text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <div
              ref={resizeRef}
              className="absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-primary/50 transition-colors"
            />
          </motion.div>
        )}

        {/* Main content area */}
        <div className="flex-1 overflow-auto flex justify-center">
          <div className="w-full max-w-5xl overflow-auto">
          {jsonlData.length === 0 ? (
            isUnrecognizedFormat ? (
            <div className="w-full flex items-center justify-center py-16">
              <div className="w-full max-w-2xl px-4">
                <UnrecognizedFormat errors={parseErrors} onUpload={handleFileUpload} />
              </div>
            </div>
            ) : (
            <div className="w-full flex items-center justify-center h-screen">
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", damping: 20 }}
                className="w-full max-w-2xl px-4"
              >
                <div className="flex flex-col gap-4">
                  <label className="relative cursor-pointer w-full">
                    <Input 
                      type="file" 
                      onChange={handleFileUpload} 
                      accept=".jsonl" 
                      className="sr-only"
                    />
                    <div className="flex flex-col items-center gap-4 p-12 border-2 border-dashed border-white/20 hover:border-primary rounded-lg bg-[#1a1a1a] hover:bg-[#222222] transition-all group">
                      <Upload className="w-16 h-16 text-primary group-hover:scale-110 transition-transform" />
                      <div className="text-center">
                        <h3 className="text-xl font-semibold text-primary mb-3">Upload your JSONL file</h3>
                        <p className="text-sm text-white/70">Click or drag and drop your file here</p>
                      </div>
                    </div>
                  </label>

                  <div className="text-center text-white/70">or</div>

                  <Button
                    variant="outline"
                    onClick={() => {
                      setJsonlData([{
                        author: newHumanAuthor(),
                        messages: [
                          {
                            id: uuidv4(),
                            role: 'system',
                            content: 'You are a helpful AI assistant.'
                          },
                          {
                            id: uuidv4(),
                            role: roleA,
                            content: 'Hello! Start a new conversation...'
                          },
                          {
                            id: uuidv4(),
                            role: roleB,
                            content: 'Hello! How can I help you today?'
                          }
                        ]
                      }]);
                      setSelectedIndex(0);
                      setShowSaveButton(true);
                      setDirtyFields({
                        'initial': true
                      });
                    }}
                    className="w-full py-8 text-lg gap-3 bg-white/5 text-white hover:bg-white/10 border-white/20 hover:border-primary transition-colors"
                  >
                    <Plus className="w-6 h-6" />
                    Start from Scratch
                  </Button>
                </div>
              </motion.div>
            </div>
            )
          ) : (
            <div className="p-4">
              <AnimatePresence>
                {parseErrors.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                  >
                    <Card className="border-destructive/50 bg-destructive/5">
                      <CardHeader className="flex flex-row items-center gap-2">
                        <AlertTriangle className="w-5 h-5 text-destructive" />
                        <CardTitle className="text-destructive text-sm font-medium">Parsing Errors</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="list-disc pl-5 space-y-1 text-sm text-destructive/90">
                          {parseErrors.map((error, index) => (
                            <li key={index}>{error}</li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence mode="wait">
                {selectedIndex !== null && (
                  <motion.div
                    key={selectedIndex}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                  >
                    <Card className="border border-white/10 bg-[#1a1a1a]">
                      <CardHeader className="bg-[#1a1a1a] sticky top-0 z-10 border-b border-white/10">
                        <CardTitle className="text-whit flex items-center gap-3">
                          <span className='text-lg font-medium pr-2'>
                            Entry {selectedIndex + 1}
                          </span>
                          <span className="text-sm font-light text-white">
                            {indexContent.prompt_id ? `Prompt ID ${indexContent.prompt_id}`:''}
                          </span>
                          <span className="ml-auto">
                          <AnimatePresence>
                            {showSaveButton && (
                            <motion.span 
                              initial={{ opacity: 0, y: 20 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: 20 }}
                              className=""
                              >
                              <Button 
                                onClick={handleSave} 
                                className="bg-primary hover:bg-primary/90 shadow-lg gap-2 pr-4"
                                >
                              <Save className="w-4 h-4" />
                              Save Changes
                          </Button>
                          </motion.span>
                            )}
                          </AnimatePresence>
                                                    <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setShowMetaPanel(!showMetaPanel)}
                            className="h-6 w-6 ml-auto text-white/50 hover:text-primary hover:bg-primary/10"
                            title="Metadata panel"
                          >
                            <Settings2 className="h-4 w-4" />
                          </Button>
                          </span>
                          </CardTitle>
                      </CardHeader>
                      <CardContent className="p-0">
                        <Reorder.Group
                          axis="y"
                          values={indexContent.messages}
                          onReorder={(newOrder) => {
                            const newData = [...jsonlData];
                            newData[selectedIndex].messages = newOrder;
                            setJsonlData(newData);
                            setDirtyFields(prev => ({...prev, [newData[selectedIndex].messages.at(-1).id]: true}));
                            setShowSaveButton(true);
                          }}
                          className="divide-y divide-white/10"
                        >
                          {indexContent.messages.map((msg: any, msgIndex: number) => (
                            <motion.div key={msg.id}>
                              {msgIndex === 0 && (
                                <div className="flex justify-center gap-2 py-2 -mt-2">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      const newData = [...jsonlData];
                                      newData[selectedIndex].messages.splice(0, 0, {
                                        id: uuidv4(),
                                        role: roleA,
                                        content: ''
                                      });
                                      setJsonlData(newData);
                                      setDirtyFields(prev => ({...prev, [newData[selectedIndex].messages[0].id]: true}));
                                      setShowSaveButton(true);
                                    }}
                                    className="gap-1 text-xs h-7 px-2 bg-white/5 text-white hover:bg-white/10 border-white/40"
                                  >
                                    <Plus className="h-3 w-3" />
                                    Insert {roleA}
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      const newData = [...jsonlData];
                                      newData[selectedIndex].messages.splice(0, 0, {
                                        id: uuidv4(),
                                        role: roleB,
                                        content: ''
                                      });
                                      setJsonlData(newData);
                                      setDirtyFields(prev => ({...prev, [newData[selectedIndex].messages[0].id]: true}));
                                      setShowSaveButton(true);
                                    }}
                                    className="gap-1 text-xs h-7 px-2 bg-white/5 text-white hover:bg-white/10 border-white/40"
                                  >
                                    <Plus className="h-3 w-3" />
                                    Insert {roleB}
                                  </Button>
                                </div>
                              )}
                              <Reorder.Item
                                value={msg}
                                id={msg.id}
                                className={`p-4 transition-colors cursor-move`}
                                whileDrag={{
                                  scale: 1.02,
                                  boxShadow: "0 8px 20px rgba(0,0,0,0.3)",
                                  backgroundColor: "rgba(255,255,255,0.05)"
                                }}
                                style={{
                                  backgroundColor: roleStyle(msg.role).bg
                                }}
                              >
                                <div className="max-w-4xl mx-auto">
                                  <div className="flex items-center justify-between gap-2 mb-2">
                                    <div className="flex items-center gap-2">
                                      <div className="cursor-move hover:bg-white/10 p-1 rounded">
                                        <DragHandleDots2Icon className="w-4 h-4 text-white/40" />
                                      </div>
                                      {(() => { const RS = roleStyle(msg.role); return <RS.Icon className={`w-4 h-4 ${RS.text}`} />; })()}
                                      <h3 className={`text-sm font-medium ${roleStyle(msg.role).text} capitalize`}>
                                        {msg.role}
                                      </h3>
                                    </div>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => {
                                        const newData = [...jsonlData];
                                        newData[selectedIndex].messages = newData[selectedIndex].messages.filter((m: any) => m.id !== msg.id);
                                        setJsonlData(newData);
                                        setDirtyFields(prev => {
                                          const newFields = {...prev};
                                          delete newFields[msg.id];
                                          return newFields;
                                        });
                                        setShowSaveButton(true);
                                      }}
                                      className="h-8 w-8 text-white/40 hover:text-destructive hover:bg-destructive/10"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </div>
                                  {(roleStyle(msg.role).thinking || msg.think) && (msg.think !== undefined || openThink[msg.id]) && (
                                    <div className="mb-2 rounded-lg border border-white/10 bg-[#151515]">
                                      <button type="button"
                                        onClick={() => setOpenThink(prev => ({ ...prev, [msg.id]: !prev[msg.id] }))}
                                        className="flex items-center gap-1.5 w-full px-2 py-1 text-[11px] text-white/40 hover:text-white/70"
                                        title="toggle thinking block"
                                      >
                                        <Brain className="w-3 h-3" />
                                        thinking
                                        {msg.think ? '' : ' (new)'}
                                      </button>
                                      {openThink[msg.id] && (
                                        <Textarea
                                          value={msg.think || ''}
                                          onChange={(e) => handleThinkChange(msg.id, e.target.value)}
                                          className={`w-full min-h-[100px] resize-y bg-transparent text-white/60 italic border-0 border-t border-white/10 rounded-none text-sm ${
                                            dirtyFields[msg.id] ? 'text-amber-200/80' : ''
                                          }`}
                                          placeholder="Reasoning (think block)"
                                        />
                                      )}
                                    </div>
                                  )}
                                  {msg.think === undefined && roleStyle(msg.role).thinking && (
                                    <Button
                                      variant="ghost"
                                      onClick={() => { handleThinkChange(msg.id, ''); setOpenThink(prev => ({ ...prev, [msg.id]: true })); }}
                                      className="h-6 px-2 text-[11px] text-white/30 hover:text-white/60 gap-1"
                                      title="add a thinking block to this turn"
                                    >
                                      <Brain className="w-3 h-3" /> add thinking
                                    </Button>
                                  )}
                                  <Textarea
                                    value={msg.content}
                                    onChange={(e) => handleInputChange(msg.id, e.target.value)}
                                    className={`w-full min-h-[200px] resize-y bg-[#1f1f1f] text-white/90 border-white/20 rounded-lg transition-all focus:border-primary focus:ring-1 focus:ring-primary ${
                                      dirtyFields[msg.id] ? 'border-amber-500 focus:border-amber-500 focus:ring-amber-500' : ''
                                    }`}
                                    placeholder={`Enter ${msg.role}'s message...`}
                                  />
                                </div>
                              </Reorder.Item>
                              <div className="flex justify-center gap-2 py-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    const newData = [...jsonlData];
                                    newData[selectedIndex].messages.splice(msgIndex + 1, 0, {
                                      id: uuidv4(),
                                      role: roleA,
                                      content: ''
                                    });
                                    setJsonlData(newData);
                                    setDirtyFields(prev => ({...prev, [newData[selectedIndex].messages[msgIndex + 1].id]: true}));
                                    setShowSaveButton(true);
                                  }}
                                  className="gap-1 text-xs h-7 px-2 bg-white/5 text-white hover:bg-white/10 border-white/40"
                                >
                                  <Plus className="h-3 w-3" />
                                  Insert {roleA}
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    const newData = [...jsonlData];
                                    newData[selectedIndex].messages.splice(msgIndex + 1, 0, {
                                      id: uuidv4(),
                                      role: roleB,
                                      content: ''
                                    });
                                    setJsonlData(newData);
                                    setDirtyFields(prev => ({...prev, [newData[selectedIndex].messages[msgIndex + 1].id]: true}));
                                    setShowSaveButton(true);
                                  }}
                                  className="gap-1 text-xs h-7 px-2 bg-white/5 text-white hover:bg-white/10 border-white/40"
                                >
                                  <Plus className="h-3 w-3" />
                                  Insert {roleB}
                                </Button>
                              </div>
                            </motion.div>
                          ))}
                        </Reorder.Group>
                      </CardContent>
                      {/* Replace the single Add Message button with two buttons */}
                      <div className="flex justify-center gap-2 p-4 border-t border-white/10">
                        <Button
                          variant="outline"
                          onClick={() => {
                            if (selectedIndex !== null) {
                              const newData = [...jsonlData];
                              newData[selectedIndex].messages.push({
                                id: uuidv4(),
                                role: roleA,
                                content: ''
                              });
                              setJsonlData(newData);
                              setDirtyFields(prev => ({...prev, [newData[selectedIndex].messages.at(-1).id]: true}));
                              setShowSaveButton(true);
                            }
                          }}
                          className="gap-2 bg-white/5 text-white hover:bg-white/10 border-white/40"
                        >
                          <Plus className="h-4 w-4" />
                          Add {roleA} message
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => {
                            if (selectedIndex !== null) {
                              const newData = [...jsonlData];
                              newData[selectedIndex].messages.push({
                                id: uuidv4(),
                                role: roleB,
                                content: ''
                              });
                              setJsonlData(newData);
                              setDirtyFields(prev => ({...prev, [newData[selectedIndex].messages.at(-1).id]: true}));
                              setShowSaveButton(true);
                            }
                          }}
                          className="gap-2 bg-white/5 text-white hover:bg-white/10 border-white/40"
                        >
                          <Plus className="h-4 w-4" />
                          Add {roleB} message
                        </Button>
                      </div>
                    </Card>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
          </div>
        </div>
            {showMetaPanel && indexContent && (
          <MetadataPanel 
          content={indexContent} 
          reviewer={reviewer} 
          onApply={applyMetadata}
          onClose={() => setShowMetaPanel(false)} 
          key={`${selectedIndex}-${indexContent.prompt_id ?? 'new'}`}
            formRevision={formRevision} />
        )}
      </div>


      <AlertDialog open={showConfirmDialog}>
        <AlertDialogContent className="bg-[#1a1a1a] border-white/10">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-white">
              <AlertTriangle className="w-5 h-5 text-destructive" />
              Unsaved Changes
            </AlertDialogTitle>
            <AlertDialogDescription className="text-white/70">
              You have unsaved changes. Are you sure you want to leave this page? Your changes will be lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={handleCancelNavigation}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmNavigation}>Confirm</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={showSystemDialog} onOpenChange={(open) => !open && setShowSystemDialog(false)}>
        <DialogContent className="bg-[#1a1a1a] border-white/10">
          <DialogHeader>
            <DialogTitle className="text-white">Edit System Message</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Textarea
              value={systemMessage}
              onChange={(e) => setSystemMessage(e.target.value)}
              className="w-full min-h-[150px] resize-y bg-[#1f1f1f] text-white/90 border-white/20 rounded-lg transition-all focus:border-primary focus:ring-1 focus:ring-primary"
              placeholder="Enter system message..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => setShowSystemDialog(false)}
              className="text-white/70 hover:text-white hover:bg-white/5"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSystemMessageSave}
              className="bg-primary hover:bg-primary/90"
            >
              Save
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add DPO Warning Dialog */}
      <AlertDialog open={showDPOWarning} onOpenChange={setShowDPOWarning}>
        <AlertDialogContent className="bg-[#1a1a1a] border-white/10">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-white">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              Insufficient Data Pairs
            </AlertDialogTitle>
            <AlertDialogDescription className="text-white/70">
              You need at least one chosen and one rejected conversation to create a valid DPO dataset. Would you like to export anyway?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel 
              onClick={() => setShowDPOWarning(false)}
              className="text-white/70 hover:text-white hover:bg-white/5"
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setShowDPOWarning(false);
                performDPOExport();
              }}
              className="bg-amber-500 hover:bg-amber-600"
            >
              Export Anyway
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}