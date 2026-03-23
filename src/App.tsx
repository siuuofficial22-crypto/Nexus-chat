/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged,
  User
} from 'firebase/auth';
import { 
  collection, 
  addDoc, 
  query, 
  orderBy, 
  limit, 
  serverTimestamp,
  onSnapshot,
  Timestamp
} from 'firebase/firestore';
import { 
  ref as storageRef, 
  uploadBytes, 
  getDownloadURL 
} from 'firebase/storage';
import { auth, db, storage } from './firebase';
import { 
  LogOut, 
  Send, 
  MessageSquare, 
  User as UserIcon,
  Loader2,
  Paperclip,
  FileText,
  Image as ImageIcon,
  Download
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Types ---
interface Message {
  id: string;
  text: string;
  uid: string;
  displayName: string;
  photoURL?: string;
  fileUrl?: string;
  fileName?: string;
  fileType?: string;
  createdAt: Timestamp | null;
}

// --- Components ---

function Login() {
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setLoading(true);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login Error:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#F5F5F0] p-4">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white p-8 rounded-[32px] shadow-sm max-w-md w-full text-center border border-black/5"
      >
        <div className="w-16 h-16 bg-[#5A5A40] rounded-full flex items-center justify-center mx-auto mb-6">
          <MessageSquare className="text-white w-8 h-8" />
        </div>
        <h1 className="text-3xl font-serif font-medium mb-2 text-[#1a1a1a]">Nexus Chat</h1>
        <p className="text-[#5A5A40]/70 mb-8 font-serif italic">Connect with people instantly.</p>
        
        <button
          onClick={handleLogin}
          disabled={loading}
          className="w-full bg-[#5A5A40] text-white py-4 rounded-full font-medium hover:bg-[#4A4A30] transition-colors flex items-center justify-center gap-3 disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="animate-spin w-5 h-5" />
          ) : (
            <>
              <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-5 h-5" referrerPolicy="no-referrer" />
              Sign in with Google
            </>
          )}
        </button>
      </motion.div>
    </div>
  );
}

function Chat({ user }: { user: User }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const q = query(
      collection(db, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Message[];
      setMessages(msgs);
      setLoading(false);
    }, (error) => {
      console.error("Firestore Error:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    const text = newMessage;
    setNewMessage('');

    try {
      await addDoc(collection(db, 'messages'), {
        text,
        uid: user.uid,
        displayName: user.displayName || 'Anonymous',
        photoURL: user.photoURL,
        createdAt: serverTimestamp()
      });
    } catch (error) {
      console.error("Send Error:", error);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const fileRef = storageRef(storage, `chat_files/${Date.now()}_${file.name}`);
      await uploadBytes(fileRef, file);
      const url = await getDownloadURL(fileRef);

      await addDoc(collection(db, 'messages'), {
        text: `Sent a file: ${file.name}`,
        uid: user.uid,
        displayName: user.displayName || 'Anonymous',
        photoURL: user.photoURL,
        fileUrl: url,
        fileName: file.name,
        fileType: file.type,
        createdAt: serverTimestamp()
      });
    } catch (error) {
      console.error("Upload Error:", error);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="flex flex-col h-screen bg-[#F5F5F0]">
      {/* Header */}
      <header className="bg-white border-b border-black/5 p-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#5A5A40] rounded-full flex items-center justify-center">
            <MessageSquare className="text-white w-5 h-5" />
          </div>
          <div>
            <h2 className="font-serif font-medium text-[#1a1a1a]">Nexus Chat</h2>
            <p className="text-[10px] uppercase tracking-widest text-[#5A5A40]/60 font-medium">Global Channel</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="hidden sm:flex flex-col items-end">
            <span className="text-sm font-medium text-[#1a1a1a]">{user.displayName}</span>
            <span className="text-[10px] text-[#5A5A40]/60 uppercase tracking-tighter">Online</span>
          </div>
          <button 
            onClick={() => signOut(auth)}
            className="p-2 text-[#5A5A40]/60 hover:text-[#FF4444] transition-colors"
            title="Sign Out"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Messages */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 space-y-6 scroll-smooth"
      >
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="animate-spin text-[#5A5A40] w-8 h-8" />
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex gap-3 ${msg.uid === user.uid ? 'flex-row-reverse' : ''}`}
              >
                <div className="flex-shrink-0">
                  {msg.photoURL ? (
                    <img 
                      src={msg.photoURL} 
                      alt={msg.displayName} 
                      className="w-10 h-10 rounded-full border border-black/5"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-10 h-10 bg-[#5A5A40]/10 rounded-full flex items-center justify-center border border-black/5">
                      <UserIcon className="text-[#5A5A40] w-5 h-5" />
                    </div>
                  )}
                </div>
                
                <div className={`max-w-[75%] sm:max-w-[60%] ${msg.uid === user.uid ? 'text-right' : ''}`}>
                  <div className="flex items-center gap-2 mb-1 px-1">
                    <span className="text-[11px] font-medium text-[#5A5A40]/80 uppercase tracking-wide">
                      {msg.uid === user.uid ? 'You' : msg.displayName}
                    </span>
                    <span className="text-[10px] text-[#5A5A40]/40">
                      {msg.createdAt?.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div className={`
                    p-4 rounded-[24px] text-sm leading-relaxed overflow-hidden
                    ${msg.uid === user.uid 
                      ? 'bg-[#5A5A40] text-white rounded-tr-none' 
                      : 'bg-white text-[#1a1a1a] rounded-tl-none border border-black/5 shadow-sm'
                    }
                  `}>
                    {msg.fileUrl && (
                      <div className="mb-3">
                        {msg.fileType?.startsWith('image/') ? (
                          <img 
                            src={msg.fileUrl} 
                            alt={msg.fileName} 
                            className="max-w-full rounded-xl border border-black/10 cursor-pointer hover:opacity-90 transition-opacity"
                            onClick={() => window.open(msg.fileUrl, '_blank')}
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <a 
                            href={msg.fileUrl} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className={`flex items-center gap-3 p-3 rounded-xl border ${msg.uid === user.uid ? 'bg-white/10 border-white/20' : 'bg-[#F5F5F0] border-black/5'} transition-colors`}
                          >
                            <div className={`p-2 rounded-lg ${msg.uid === user.uid ? 'bg-white/20' : 'bg-[#5A5A40]/10'}`}>
                              <FileText className={msg.uid === user.uid ? 'text-white' : 'text-[#5A5A40]'} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-medium truncate">{msg.fileName}</p>
                              <p className={`text-[10px] ${msg.uid === user.uid ? 'text-white/60' : 'text-[#5A5A40]/60'}`}>Click to download</p>
                            </div>
                            <Download className="w-4 h-4 opacity-50" />
                          </a>
                        )}
                      </div>
                    )}
                    {msg.text && (
                      <p className={msg.fileUrl ? 'mt-2' : ''}>
                        {msg.fileUrl && msg.text.startsWith('Sent a file:') ? '' : msg.text}
                      </p>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>

      {/* Input */}
      <div className="p-4 bg-white border-t border-black/5">
        <form onSubmit={handleSendMessage} className="max-w-4xl mx-auto flex gap-2">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="bg-[#F5F5F0] text-[#5A5A40] p-3 rounded-full hover:bg-[#E5E5E0] transition-colors disabled:opacity-50"
            title="Attach File"
          >
            {uploading ? <Loader2 className="animate-spin w-5 h-5" /> : <Paperclip className="w-5 h-5" />}
          </button>
          
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Type your message..."
            className="flex-1 bg-[#F5F5F0] border-none rounded-full px-6 py-3 text-sm focus:ring-2 focus:ring-[#5A5A40]/20 outline-none transition-all"
          />
          <button
            type="submit"
            disabled={!newMessage.trim() || uploading}
            className="bg-[#5A5A40] text-white p-3 rounded-full hover:bg-[#4A4A30] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className="w-5 h-5" />
          </button>
        </form>
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#F5F5F0]">
        <Loader2 className="animate-spin text-[#5A5A40] w-10 h-10" />
      </div>
    );
  }

  return (
    <div className="min-h-screen font-sans selection:bg-[#5A5A40]/20">
      {user ? <Chat user={user} /> : <Login />}
    </div>
  );
}
