import React, { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Paperclip, Send, Bot, User, X, CornerDownLeft, File as FileIcon, Loader2, BrainCircuit, Moon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/components/ui/use-toast';
import backend from '~backend/client';
import type { AIMessage, AIConversation, StreamMessage } from '~backend/ai/assistant';

const AIAssistant = () => {
  const [currentConversation, setCurrentConversation] = useState<AIConversation | null>(null);
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [input, setInput] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [contextType, setContextType] = useState('general');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch conversation history when a conversation is selected
  const { data: conversationData, isLoading: isConversationLoading } = useQuery({
    queryKey: ['aiConversation', currentConversation?.id],
    queryFn: () => backend.ai.getConversation({ id: currentConversation!.id }),
    enabled: !!currentConversation,
    onSuccess: (data) => {
      setMessages(data.messages || []);
    },
  });

  // Fetch list of conversations
  const { data: conversationsList } = useQuery({
    queryKey: ['aiConversations'],
    queryFn: () => backend.ai.listConversations(),
  });

  useEffect(() => {
    // Auto-scroll to bottom
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = async () => {
    if (!input.trim() && !selectedFile) return;

    setIsSending(true);
    const tempId = `temp_${Date.now()}`;
    const userMessage: AIMessage = {
      id: tempId,
      conversation_id: currentConversation?.id || '',
      role: 'user',
      content: input + (selectedFile ? `\n\n[File attached: ${selectedFile.name}]` : ''),
      metadata: { file_name: selectedFile?.name },
      created_at: new Date(),
    };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setSelectedFile(null);

    const stream = selectedFile
      ? backend.ai.analyzeFile({ file: selectedFile, message: input, conversation_id: currentConversation?.id, context_type: contextType })
      : backend.ai.chat({ message: input, conversation_id: currentConversation?.id, context_type: contextType });

    let assistantMessage: AIMessage | null = null;

    for await (const chunk of stream) {
      if (chunk.type === 'conversation' && typeof chunk.payload === 'object') {
        if (!currentConversation) {
          setCurrentConversation(chunk.payload);
        }
      } else if (chunk.type === 'data') {
        if (!assistantMessage) {
          assistantMessage = {
            id: `assistant_${Date.now()}`,
            conversation_id: currentConversation?.id || '',
            role: 'assistant',
            content: chunk.payload,
            metadata: {},
            created_at: new Date(),
          };
          setMessages((prev) => [...prev.filter(m => m.id !== tempId), userMessage, assistantMessage!]);
        } else {
          assistantMessage.content += chunk.payload;
          setMessages((prev) => [...prev]); // Trigger re-render
        }
      } else if (chunk.type === 'error') {
        toast({
          title: 'Error',
          description: chunk.payload,
          variant: 'destructive',
        });
        setMessages(prev => prev.filter(m => m.id !== tempId && m.id !== assistantMessage?.id));
        break;
      }
    }

    setIsSending(false);
    queryClient.invalidateQueries({ queryKey: ['aiConversations'] });
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      setSelectedFile(event.target.files[0]);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <Card className="w-full h-[70vh] flex flex-col">
      <CardHeader>
        <div className="flex justify-between items-center">
          <CardTitle className="flex items-center gap-2">
            <Bot /> Aether Assistant
          </CardTitle>
          <div className="flex gap-2">
            <Button variant={contextType === 'dream' ? 'secondary' : 'ghost'} size="sm" onClick={() => setContextType('dream')}>
              <Moon className="w-4 h-4 mr-2" />
              Dream
            </Button>
            <Button variant={contextType === 'meditation' ? 'secondary' : 'ghost'} size="sm" onClick={() => setContextType('meditation')}>
              <BrainCircuit className="w-4 h-4 mr-2" />
              Meditation
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden">
        <ScrollArea className="h-full" ref={scrollAreaRef}>
          <div className="p-4 space-y-4">
            {messages.map((message) => (
              <div key={message.id} className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : ''}`} data-testid={message.role === 'assistant' ? 'assistant-message' : 'user-message'}>
                {message.role === 'assistant' && <Avatar className="w-8 h-8"><AvatarFallback>A</AvatarFallback></Avatar>}
                <div className={`p-3 rounded-lg max-w-[80%] ${message.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                  <p className="whitespace-pre-wrap">{message.content}</p>
                </div>
                {message.role === 'user' && <Avatar className="w-8 h-8"><AvatarFallback>U</AvatarFallback></Avatar>}
              </div>
            ))}
            {isSending && messages[messages.length - 1]?.role === 'user' && (
              <div className="flex gap-3" data-testid="loading-spinner">
                <Avatar className="w-8 h-8"><AvatarFallback>A</AvatarFallback></Avatar>
                <div className="p-3 rounded-lg bg-muted flex items-center">
                  <Loader2 className="w-5 h-5 animate-spin" />
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>
      <CardFooter className="p-4 border-t">
        <div className="flex w-full gap-2 items-end">
          <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" />
          <Button variant="ghost" size="icon" onClick={() => fileInputRef.current?.click()}>
            <Paperclip className="w-5 h-5" />
          </Button>
          <div className="flex-1 relative">
            {selectedFile && (
              <div className="absolute bottom-full left-0 mb-1 w-full p-2 bg-muted rounded-t-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileIcon className="w-5 h-5" />
                    <span className="text-sm">{selectedFile.name}</span>
                  </div>
                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setSelectedFile(null)}>
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask Aether anything..."
              className="pr-12"
              disabled={isSending}
            />
          </div>
          <Button onClick={handleSendMessage} disabled={isSending} data-testid="send-button">
            <Send className="w-5 h-5" />
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
};

export default AIAssistant;